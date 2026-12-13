import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../app.js';

let server;
let baseUrl;

before(async () => {
  server = createApp().listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  );
});

test('health route responds without database access', async () => {
  const response = await fetch(`${baseUrl}/healthz`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: 'ok' });
});

test('protected user API rejects unauthenticated requests', async () => {
  const response = await fetch(`${baseUrl}/api/user/current-user`);
  assert.equal(response.status, 401);
});

test('Google auth route rejects missing Firebase ID tokens', async () => {
  const response = await fetch(`${baseUrl}/api/auth/google`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Claimed User', email: 'candidate@example.com' }),
  });
  assert.equal(response.status, 400);
});
