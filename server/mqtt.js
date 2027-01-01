import { readFile } from 'node:fs/promises';
import { connect } from 'mqtt';
import mongoose, { Schema } from 'mongoose';
import { heartbeatStatus } from './demo.js';
import { liveTelemetry, parseTelemetry, telemetryTopic } from './telemetry.js';

const readingSchema = new Schema({
  deviceId: { type: String, required: true, unique: true },
  observedAt: { type: Date, required: true },
  receivedAt: { type: Date, required: true },
  version: { type: Number, required: true },
  cpuPercent: Number,
  freeHeapBytes: Number,
  uptimeMs: Number,
  packetLossPercent: Number,
}, { versionKey: false });

export const LiveReading = mongoose.model('LiveReading', readingSchema);

export async function saveLatestReading(reading) {
  const filter = { deviceId: reading.deviceId, observedAt: { $lt: reading.observedAt } };
  const update = { $set: reading };
  try {
    await LiveReading.updateOne(filter, update, { upsert: true });
  } catch (error) {
    if (error.code !== 11000) throw error;
    // A newer reading may have won the insert, or this may be a duplicate delivery.
    await LiveReading.updateOne(filter, update);
  }
}

export async function createMqttTelemetry(settings, logger = console) {
  if (!settings) return liveTelemetry;
  const ca = await readFile(settings.caFile);
  await LiveReading.init();
  const client = connect(settings.url, {
    username: settings.username,
    password: settings.password,
    ca,
    rejectUnauthorized: true,
    protocolVersion: 4,
    clean: true,
    resubscribe: false,
    reconnectPeriod: 3000,
    connectTimeout: 6000,
    keepalive: 30,
  });
  let connection = 'Connecting';
  let lastError;

  client.on('connect', () => {
    client.subscribe(telemetryTopic, { qos: 1 }, (error, topics) => {
      if (!client.connected) return;
      connection = !error && topics?.[0]?.qos < 128 ? 'Connected' : 'Subscription refused';
      if (connection === 'Connected') lastError = undefined;
      else logger.warn('MQTT subscription was refused');
    });
  });
  client.on('offline', () => { connection = 'Disconnected'; });
  client.on('close', () => { connection = 'Disconnected'; });
  client.on('reconnect', () => { connection = 'Reconnecting'; });
  client.on('error', (error) => {
    const code = error.code ?? error.name;
    if (lastError !== code) logger.warn('MQTT connection error', code);
    lastError = code;
  });
  client.on('message', (topic, payload, packet) => {
    const reading = parseTelemetry(topic, payload, { retained: packet.retain });
    if (reading) saveLatestReading(reading).catch((error) => logger.error('MQTT reading could not be stored', error.name));
  });

  const status = () => ({ connection, receivesTelemetry: connection === 'Connected', publishesCommands: false });
  return {
    mode: 'mqtt',
    status,
    async snapshot() {
      const rows = await LiveReading.find().select('-_id').sort({ deviceId: 1 }).lean();
      const updatedAt = new Date();
      const readings = rows.map((row) => {
        const age = Math.max(0, updatedAt - row.observedAt, updatedAt - row.receivedAt);
        return { ...row, freshness: connection === 'Connected' ? heartbeatStatus(age) : 'Unknown' };
      });
      return { ...status(), updatedAt, readings };
    },
    close: () => client.endAsync(true),
  };
}
