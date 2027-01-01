import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadConfig } from '../server/config.js';
import { continuityFromHeartbeat, evidence, heartbeatStatus, summarizeLineage } from '../server/demo.js';
import { csvValue, simulatedHistory } from '../server/operations.js';
import { liveTelemetry, parseTelemetry, telemetrySchema } from '../server/telemetry.js';

test('invalid or stale heartbeats do not imply device health or active continuity', () => {
  assert.equal(heartbeatStatus(null), 'Unknown');
  assert.equal(heartbeatStatus(-1), 'Unknown');
  assert.equal(heartbeatStatus(29_999), 'Online');
  assert.equal(heartbeatStatus(30_000), 'Stale');
  assert.equal(heartbeatStatus(90_000), 'Offline');
  assert.equal(continuityFromHeartbeat(90_000), 'Suspected outage');
});

test('relay copies share their root and missing or cyclic ancestry remains unknown', () => {
  const loop = { ...evidence[1], id: 'LOOP', parents: ['LOOP'] };
  const independentLookingRelay = { ...evidence[1], id: 'BAD', parents: [] };
  const result = summarizeLineage([...evidence, loop, independentLookingRelay]);
  assert.equal(result.independentOrigins, 2);
  assert.deepEqual(result.lineage[1].roots, ['EV-301']);
  assert.deepEqual(result.lineage.slice(3).map((item) => item.roots), [null, null, null]);
});

test('requests persist their correlation and display results only after each simulated transition', () => {
  const command = { issuedAt: new Date(0), expiresAt: new Date(30_000), target: 'PEER-01' };
  assert.deepEqual(simulatedHistory(command, 1).map((step) => step.status), ['RECEIVED']);
  assert.deepEqual(simulatedHistory(command, 6000).map((step) => step.status), ['RECEIVED', 'VALIDATING', 'ACCEPTED']);
  assert.equal(simulatedHistory(command, 8000).at(-1).status, 'COMPLETED');
  assert.equal(simulatedHistory({ ...command, expiresAt: new Date(3000) }, 8000).at(-1).status, 'EXPIRED');
  assert.equal(simulatedHistory({ ...command, target: 'PEER-04' }, 8000).at(-1).status, 'REJECTED');
});

test('telemetry validates units, topic identity, timestamps and replayed retained packets', () => {
  const sample = { version: 1, deviceId: 'PEER-01', observedAt: '2026-01-15T09:00:00Z', cpuPercent: 21, freeHeapBytes: null, uptimeMs: 10, packetLossPercent: 0 };
  assert.equal(telemetrySchema.safeParse(sample).success, true);
  assert.equal(telemetrySchema.safeParse({ ...sample, cpuPercent: 101 }).success, false);
  assert.equal(telemetrySchema.safeParse({ ...sample, extra: 1 }).success, false);
  assert.equal(telemetrySchema.safeParse({ ...sample, observedAt: 'not a timestamp' }).success, false);
  assert.deepEqual(liveTelemetry.status(), { connection: 'Disabled', receivesTelemetry: false, publishesCommands: false });
  const payload = Buffer.from(JSON.stringify(sample));
  const receivedAt = new Date(sample.observedAt);
  const topic = 'orx/nodes/PEER-01/telemetry';
  assert.equal(parseTelemetry(topic, payload, { receivedAt })?.deviceId, sample.deviceId);
  assert.equal(parseTelemetry('orx/nodes/OTHER/telemetry', payload, { receivedAt }), null);
  assert.equal(parseTelemetry(topic, payload, { receivedAt, retained: true }), null);
  assert.equal(parseTelemetry(topic, payload, { receivedAt: new Date(receivedAt.getTime() + 61_000) }), null);
  assert.equal(parseTelemetry(topic, Buffer.alloc(2049), { receivedAt }), null);
});

test('the live adapter requires TLS, a CA file and separate broker credentials', () => {
  const env = { MQTT_URL: 'mqtts://127.0.0.1:8883', MQTT_USERNAME: 'reader', MQTT_PASSWORD: 'device-secret', MQTT_CA_FILE: 'ca.crt' };
  assert.equal(loadConfig(env).mqtt.caFile, 'ca.crt');
  assert.throws(() => loadConfig({ ...env, MQTT_URL: 'mqtt://127.0.0.1:1883' }));
  assert.throws(() => loadConfig({ ...env, MQTT_URL: 'mqtts://reader:secret@localhost:8883' }));
  assert.throws(() => loadConfig({ ...env, MQTT_CA_FILE: undefined }));
});

test('production requires an exact HTTPS browser origin', () => {
  assert.throws(() => loadConfig({ NODE_ENV: 'production', APP_ORIGIN: 'http://localhost:5173' }));
  assert.throws(() => loadConfig({ APP_ORIGIN: 'http://localhost:5173/path' }));
  assert.equal(loadConfig({ NODE_ENV: 'production', APP_ORIGIN: 'https://demo.example' }).production, true);
});

test('CSV export quotes fields and neutralises spreadsheet formulas', () => {
  assert.equal(csvValue('Normal, "quoted"'), '"Normal, ""quoted"""');
  assert.equal(csvValue('  =1+1'), `"'  =1+1"`);
  assert.equal(csvValue(null), '""');
});
