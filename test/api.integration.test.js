import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { test } from 'node:test';
import mongoose from 'mongoose';
import { createApp } from '../server/app.js';
import { createAccount } from '../server/auth.js';
import { connectDatabase } from '../server/database.js';
import { Command } from '../server/operations.js';

const mongo = process.env.ORX_TEST_MONGO_URI;

test('real MongoDB API: origin, sessions, roles, idempotency, exports and logout', { skip: !mongo }, async () => {
  const uri = new URL(mongo);
  uri.pathname = `/orx_test_${randomBytes(8).toString('hex')}`;
  await connectDatabase(uri.toString());
  let server;
  try {
    await Command.init();
    const origin = 'http://demo.test';
    const password = randomBytes(24).toString('base64url');
    for (const role of ['VIEWER', 'OPERATOR', 'AUDITOR', 'ADMINISTRATOR']) {
      await createAccount({ username: role.toLowerCase(), role, password });
    }
    server = createApp({ origin, production: false }).listen(0, '127.0.0.1');
    await once(server, 'listening');
    const base = `http://127.0.0.1:${server.address().port}/api`;
    const get = (path, cookie) => fetch(base + path, { headers: cookie ? { cookie } : {} });
    const post = (path, body, cookie, requestOrigin = origin) => fetch(base + path, {
      method: 'POST',
      headers: { origin: requestOrigin, 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
      body: JSON.stringify(body),
    });
    const login = async (username) => {
      const result = await post('/login', { username, password });
      assert.equal(result.status, 200);
      const cookie = result.headers.get('set-cookie');
      assert.match(cookie, /HttpOnly/i);
      assert.match(cookie, /SameSite=Strict/i);
      return cookie.split(';')[0];
    };

    assert.equal((await get('/snapshot')).status, 401);
    assert.equal((await get('/live/telemetry')).status, 401);
    assert.equal((await post('/login', { username: 'viewer', password }, null, 'http://other.test')).status, 403);
    assert.equal((await post('/login', { username: 'viewer', password: 'incorrect password' })).status, 401);
    const viewer = await login('viewer');
    const operator = await login('operator');
    const auditor = await login('auditor');
    const admin = await login('administrator');
    const snapshot = await get('/snapshot', viewer);
    assert.equal(snapshot.status, 200);
    assert.equal(snapshot.headers.get('cache-control'), 'no-store');
    assert.equal(snapshot.headers.get('x-powered-by'), null);
    assert.ok(snapshot.headers.get('content-security-policy').includes("frame-ancestors 'none'"));
    const data = await snapshot.json();
    assert.equal(data.mode, 'DEMO');
    assert.equal(data.nodes.length, 6);
    assert.equal(data.live.publishesCommands, false);
    const live = await (await get('/live/telemetry', viewer)).json();
    assert.equal(live.connection, 'Disabled');
    assert.deepEqual(live.readings, []);
    assert.equal((await get('/ledger', viewer)).status, 403);
    assert.equal((await get('/users', operator)).status, 403);
    assert.equal((await get('/users', admin)).status, 200);

    const input = { action: 'HEALTH_CHECK', target: 'PEER-01', reason: 'Integration test', requestKey: randomUUID() };
    assert.equal((await post('/requests', input, viewer)).status, 403);
    assert.equal((await post('/requests', input, auditor)).status, 403);
    assert.equal((await post('/requests', { ...input, action: 'REVIEW_AUTHORITY' }, operator)).status, 403);
    assert.equal((await post('/requests', { ...input, target: 'UNKNOWN' }, operator)).status, 422);
    const calls = await Promise.all([post('/requests', input, operator), post('/requests', input, operator)]);
    assert.deepEqual(calls.map((response) => response.status).sort(), [200, 201]);
    const [first, second] = await Promise.all(calls.map((response) => response.json()));
    assert.equal(first.request.id, second.request.id);
    assert.equal(first.request.status, 'RECEIVED');
    assert.equal(await Command.countDocuments(), 1);
    assert.equal((await post('/requests', { ...input, reason: 'Different request' }, operator)).status, 409);
    const ledger = await get('/ledger?type=Request&format=csv', auditor);
    assert.equal(ledger.status, 200);
    assert.match(ledger.headers.get('content-disposition'), /attachment/);
    assert.match(await ledger.text(), /RECEIVED/);
    assert.equal((await post('/logout', {}, operator)).status, 204);
    assert.equal((await get('/requests', operator)).status, 401);
  } finally {
    if (server) await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});
