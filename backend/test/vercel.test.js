const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { once } = require('node:events');
const staged = process.env.TEST_STAGED_API === '1';
const mongoose = staged ? require('../../frontend/server-build/node_modules/mongoose') : require('mongoose');

process.env.VERCEL = '1';
process.env.NODE_ENV = 'production';
process.env.FRONTEND_URL = '';
const name = 'taskflow_function_' + randomUUID();
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27018/' + name;
process.env.JWT_SECRET = randomUUID();
const app = staged ? require('../../frontend/api/server.js').default : require('../../api/server');
const server = app.listen(0, '127.0.0.1');

after(async () => {
  server.close();
  if (mongoose.connection.name === name) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test('Vercel entry point serves concurrent cold requests and authenticated writes', async () => {
  if (!server.listening) await once(server, 'listening');
  const url = 'http://127.0.0.1:' + server.address().port + '/api';
  const secret = process.env.JWT_SECRET;
  delete process.env.JWT_SECRET;
  assert.equal((await fetch(url + '/health')).status, 503);
  process.env.JWT_SECRET = secret;
  const requests = await Promise.all(
    ['/health', '/tasks', '/projects'].map((path) => fetch(url + path))
  );
  assert.deepEqual(
    requests.map((r) => r.status),
    [200, 401, 401]
  );
  assert.equal((await requests[0].json()).database, 'connected');
  const headers = {
    'Content-Type': 'application/json',
    Origin: 'https://task-manager-lawish1.vercel.app',
  };
  const signup = await fetch(url + '/auth/register', {
    method: 'POST',
    headers,
    body: JSON.stringify({ name: 'Demo', email: 'demo@example.org', password: randomUUID() }),
  });
  assert.equal(signup.status, 201);
  headers.Authorization = 'Bearer ' + (await signup.json()).token;
  const project = await fetch(url + '/projects', {
    method: 'POST',
    headers,
    body: JSON.stringify({ name: 'Launch' }),
  });
  assert.equal(project.status, 201);
  const list = await fetch(url + '/projects', { headers });
  assert.equal((await list.json()).projects[0].name, 'Launch');
});
