import { createRequire } from 'node:module';
const mongoose = createRequire(new URL('../../backend/package.json', import.meta.url))('mongoose');

export default async function cleanup() {
  const name = process.env.TASKFLOW_TEST_DB;
  if (!/^taskflow_browser_[a-f\d-]{36}$/.test(name)) throw Error('Invalid test database');
  await mongoose.connect('mongodb://127.0.0.1:27018/' + name);
  try {
    await mongoose.connection.dropDatabase();
  } finally {
    await mongoose.disconnect();
  }
}
