import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';

process.env.CLIENT_URL = 'http://localhost:5173';
process.env.JWT_SECRET = 'test-secret';

test('health endpoint returns service status', async () => {
  const response = await request(createApp()).get('/api/health');
  assert.equal(response.status, 200);
  assert.equal(response.body.success, true);
  assert.equal(response.body.status, 'ok');
});

test('protected route rejects unauthenticated requests', async () => {
  const response = await request(createApp()).get('/api/auth/me');
  assert.equal(response.status, 401);
  assert.equal(response.body.success, false);
});

test('unknown routes return a JSON 404', async () => {
  const response = await request(createApp()).get('/api/does-not-exist');
  assert.equal(response.status, 404);
  assert.equal(response.body.success, false);
});
