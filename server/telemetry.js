import { z } from 'zod';

export const telemetryTopic = 'orx/nodes/+/telemetry';
const deviceTopic = /^orx\/nodes\/([A-Z0-9][A-Z0-9-]{0,39})\/telemetry$/;
const maxClockDifference = 60_000;

export const telemetrySchema = z.strictObject({
  version: z.literal(1),
  deviceId: z.string().regex(/^[A-Z0-9][A-Z0-9-]{0,39}$/),
  observedAt: z.iso.datetime(),
  cpuPercent: z.number().min(0).max(100).nullable(),
  freeHeapBytes: z.number().int().nonnegative().nullable(),
  uptimeMs: z.number().int().nonnegative().nullable(),
  packetLossPercent: z.number().min(0).max(100).nullable(),
});

export function parseTelemetry(topic, payload, { retained = false, receivedAt = new Date() } = {}) {
  const deviceId = deviceTopic.exec(topic)?.[1];
  if (!deviceId || retained || payload.length > 2048) return null;
  let data;
  try {
    data = telemetrySchema.safeParse(JSON.parse(payload.toString('utf8')));
  } catch {
    return null;
  }
  if (!data.success || data.data.deviceId !== deviceId) return null;
  const observedAt = new Date(data.data.observedAt);
  if (Math.abs(observedAt - receivedAt) > maxClockDifference) return null;
  return { ...data.data, observedAt, receivedAt };
}

function disabledStatus() {
  return { connection: 'Disabled', receivesTelemetry: false, publishesCommands: false };
}

export const liveTelemetry = Object.freeze({
  mode: 'disabled',
  status: disabledStatus,
  async snapshot() {
    return { ...disabledStatus(), updatedAt: new Date(), readings: [] };
  },
  async close() {},
});
