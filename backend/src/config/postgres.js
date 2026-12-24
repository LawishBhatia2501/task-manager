// PostgreSQL storage for the Mongoose operations used by this application.
// The driver boundary preserves schema validation, population and timestamps.
const { Pool } = require('pg');
const { find, updateOne } = require('mingo');
const mongoose = require('mongoose');
const { EJSON } = mongoose.mongo.BSON;
const table = 'taskflow_documents';
let pool;
let initializing;

async function transaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

function makeCollection(model) {
  const name = model.collection.name;
  const uniqueField = Object.keys(model.schema.paths).find((k) => model.schema.paths[k].options.unique);
  const key = (doc) => (uniqueField ? doc[uniqueField] : null);
  async function persist(fn) {
    try {
      return await fn();
    } catch (error) {
      if (error.code !== '23505') throw error;
      // Preserve the duplicate-key contract without exposing raw SQL errors.
      throw Object.assign(new Error('Duplicate value'), {
        name: 'MongoServerError',
        code: 11000,
        keyPattern: { [uniqueField || '_id']: 1 },
      });
    }
  }

  async function read(filter, client = pool, lock = false) {
    const args = [name];
    const where = ['collection = $1'];
    const equal = (column, value) => {
      if (typeof value === 'string' || value instanceof mongoose.Types.ObjectId) {
        args.push(String(value));
        where.push(column + ' = $' + args.length);
      }
    };
    equal('id', filter._id);
    if (uniqueField) equal('unique_key', filter[uniqueField]);
    equal('owner_id', filter.owner);
    const { rows } = await client.query(
      'SELECT body FROM ' +
        table +
        ' WHERE ' +
        where.join(' AND ') +
        (lock ? ' ORDER BY id FOR UPDATE' : ''),
      args
    );
    return rows.map((row) => EJSON.deserialize(row.body));
  }

  async function select(filter = {}, options = {}) {
    const cursor = find(await read(filter), filter, options.projection || {});
    if (options.sort) cursor.sort(options.sort);
    if (options.skip) cursor.skip(options.skip);
    if (options.limit) cursor.limit(Math.abs(options.limit));
    return cursor.all();
  }

  // Recheck assignment and membership predicates under row locks.
  async function mutate(filter, changes, many, options) {
    return persist(() =>
      transaction(async (client) => {
        const docs = find(await read(filter, client, true), filter).all();
        const selected = many ? docs : docs.slice(0, 1);
        let value = null;
        let modifiedCount = 0;
        for (const doc of selected) {
          const id = String(doc._id);
          if (!changes) {
            await client.query('DELETE FROM ' + table + ' WHERE collection=$1 AND id=$2', [name, id]);
            value = doc;
            continue;
          }
          const before = EJSON.stringify(doc);
          const update = { ...changes };
          delete update.$setOnInsert;
          updateOne([doc], {}, update);
          const body = EJSON.stringify(doc);
          if (body !== before) {
            await client.query(
              'UPDATE ' + table + ' SET body=$3, unique_key=$4 WHERE collection=$1 AND id=$2',
              [name, id, body, key(doc)]
            );
            modifiedCount++;
          }
          value = options?.returnDocument === 'after' ? doc : EJSON.parse(before);
        }
        return {
          acknowledged: true,
          value,
          matchedCount: selected.length,
          modifiedCount,
          deletedCount: changes ? 0 : selected.length,
        };
      })
    );
  }

  return {
    find: (filter, options) => ({ toArray: () => select(filter, options) }),
    findOne: async (filter, options) => (await select(filter, { ...options, limit: 1 }))[0] || null,
    async insertOne(doc) {
      await persist(() =>
        pool.query(
          'INSERT INTO ' + table + ' (collection,id,unique_key,owner_id,body) VALUES ($1,$2,$3,$4,$5)',
          [name, String(doc._id), key(doc), doc.owner?.toString(), EJSON.stringify(doc)]
        )
      );
      return { acknowledged: true, insertedId: doc._id };
    },
    updateOne: (filter, changes) => mutate(filter, changes, false),
    updateMany: (filter, changes) => mutate(filter, changes, true),
    deleteOne: (filter) => mutate(filter, null, false),
    deleteMany: (filter) => mutate(filter, null, true),
    findOneAndDelete: async (filter) => (await mutate(filter, null, false)).value,
    findOneAndUpdate: async (filter, changes, options) =>
      (await mutate(filter, changes, false, options)).value,
  };
}

async function initialize() {
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 5,
      connectionTimeoutMillis: 8000,
      idleTimeoutMillis: 10000,
      allowExitOnIdle: true,
    });
    pool.on('error', (error) => console.error('Database connection lost', error.name));
  }
  await transaction(async (client) => {
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [table]);
    await client.query(
      'CREATE TABLE IF NOT EXISTS ' +
        table +
        ' (collection text NOT NULL, id text NOT NULL, unique_key text, owner_id text, body jsonb NOT NULL, PRIMARY KEY(collection,id), UNIQUE(collection,unique_key))'
    );
    await client.query(
      'CREATE INDEX IF NOT EXISTS ' + table + '_owner ON ' + table + '(collection,owner_id)'
    );
  });
  for (const model of Object.values(mongoose.models)) {
    model.collection.collection = makeCollection(model);
    model.collection.buffer = false;
  }
}
async function connectPostgres() {
  initializing ??= initialize().catch((err) => {
    initializing = undefined;
    throw err;
  });
  await initializing;
}
async function postgresReady() {
  try {
    await pool.query('SELECT 1');
    return true;
  } catch {
    return false;
  }
}
async function closePostgres() {
  await pool?.end();
  pool = undefined;
  initializing = undefined;
}
module.exports = { connectPostgres, postgresReady, closePostgres };
