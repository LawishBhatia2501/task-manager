const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { once } = require('node:events');
const mongoose = require('mongoose');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = randomUUID();
if (process.env.TEST_POSTGRES_URL) {
  process.env.DATABASE_URL = process.env.TEST_POSTGRES_URL;
  process.env.MONGODB_URI = '';
}
const app = require('../src/server');
const dbName = 'taskflow_test_' + randomUUID();
let server, owner, member, project, task;

async function api(path, token, method = 'GET', body, status = 200) {
  const res = await fetch('http://127.0.0.1:' + server.address().port + '/api' + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  assert.equal(res.status, status, method + ' ' + path + ': ' + (data.error?.message || res.status));
  return data;
}

const credentials = (name) => ({ name, email: name + '@example.org', password: 'test-only-password' });

before(async () => {
  if (process.env.TEST_POSTGRES_URL) await require('../src/config/database').connectDatabase();
  else
    await mongoose.connect(process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27018', {
      dbName,
      serverSelectionTimeoutMS: 5000,
    });
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  owner = await api('/auth/register', null, 'POST', credentials('Alex'), 201);
  member = await api('/auth/register', null, 'POST', credentials('Rae'), 201);
  project = (await api('/projects', owner.token, 'POST', { name: 'Website' }, 201)).project;
  await api(
    '/projects/' + project.id + '/members',
    owner.token,
    'POST',
    { userEmail: member.user.email },
    201
  );
  const create = (token, projectId) =>
    api(
      '/tasks',
      token,
      'POST',
      {
        projectId,
        title: 'Publish',
        priority: 'High',
        dueDate: new Date().toISOString().slice(0, 10),
      },
      201
    );
  task = (await create(owner.token, project.id)).task;
  await api('/tasks/' + task.id + '/assign', owner.token, 'PUT', { assigneeId: member.user.id });
  const personal = await api('/projects', member.token, 'POST', { name: 'Personal' }, 201);
  await create(member.token, personal.project.id);
});
after(async () => {
  server?.close();
  if (process.env.TEST_POSTGRES_URL) await require('../src/config/postgres').closePostgres();
  if (mongoose.connection.name === dbName && mongoose.connection.readyState === 1)
    await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test('health, sign-in, duplicate registration and session checks', async () => {
  assert.equal((await api('/health')).database, 'connected');
  await api('/auth/me', null, 'GET', undefined, 401);
  await api('/auth/register', null, 'POST', credentials('Alex'), 409);
  await api('/auth/login', null, 'POST', { ...credentials('Alex'), password: 'incorrect' }, 401);
  const session = await api('/auth/login', null, 'POST', credentials('Alex'));
  assert.equal((await api('/auth/me', session.token)).user.id, owner.user.id);
});

test('dashboard includes both managed and assigned work', async () => {
  const list = await api('/tasks', member.token);
  const metrics = await api('/dashboard/metrics', member.token);
  assert.equal(list.tasks.length, 2);
  assert.equal(metrics.totalTasks, 2);
  assert.equal(metrics.tasksByStatus['To Do'], 2);
});

test('due today is not overdue', async () => {
  assert.equal((await api('/dashboard/metrics', owner.token)).overdueTasks, 0);
});

test('assignees can change status but cannot delete or reassign', async () => {
  const path = '/tasks/' + task.id;
  await api(path, member.token, 'DELETE', undefined, 403);
  await api(path + '/assign', member.token, 'PUT', { assigneeId: owner.user.id }, 403);
  await api(path + '/status', member.token, 'PUT', { status: 'In Progress' });
  assert.equal((await api('/dashboard/metrics', owner.token)).tasksByStatus['In Progress'], 1);
});

test('removing a member revokes task reads and writes and clears assignments', async () => {
  await api('/projects/' + project.id + '/members/' + member.user.id, owner.token, 'DELETE');
  await api('/tasks?projectId=' + project.id, member.token, 'GET', undefined, 403);
  assert.equal((await api('/tasks', member.token)).tasks.length, 1);
  await api('/tasks/' + task.id + '/status', member.token, 'PUT', { status: 'Done' }, 403);
  assert.equal((await api('/tasks', owner.token)).tasks[0].assignee, null);
});

test('admins can create with an assignee, edit, unassign and delete', async () => {
  const data = { projectId: project.id, title: 'Plan', assigneeId: owner.user.id, priority: 'Medium' };
  await api('/tasks', owner.token, 'POST', { ...data, assigneeId: member.user.id }, 400);
  const { task: created } = await api('/tasks', owner.token, 'POST', data, 201);
  assert.equal(created.assigneeId, owner.user.id);
  const path = '/tasks/' + created.id;
  const edit = { ...data, title: 'Plan launch', dueDate: '2020-01-03', assigneeId: null };
  await api(path, member.token, 'PUT', edit, 403);
  await api(path, owner.token, 'PUT', edit);
  const updated = (await api('/tasks', owner.token)).tasks.find((t) => t.id === created.id);
  assert.equal(updated.title, edit.title);
  assert.equal(updated.assignee, null);
  assert.equal((await api('/dashboard/metrics', owner.token)).overdueTasks, 1);
  await api(path, owner.token, 'DELETE');
  await api(path, owner.token, 'DELETE', undefined, 404);
});
