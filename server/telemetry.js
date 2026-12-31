import { z } from 'zod';

// Versioned application contract reserved for a future adapter.
export const telemetrySchema = z.strictObject({
  version: z.literal(1),
  deviceId: z.string().regex(/^[A-Z0-9][A-Z0-9-]{0,39}$/),
  observedAt: z.iso.datetime(),
  cpuPercent: z.number().min(0).max(100).nullable(),
  freeHeapBytes: z.number().int().nonnegative().nullable(),
  uptimeMs: z.number().int().nonnegative().nullable(),
  packetLossPercent: z.number().min(0).max(100).nullable(),
});

export const liveTelemetry = Object.freeze({
  mode: 'disabled',
  status() {
    return { connection: 'Disabled', receivesTelemetry: false, publishesCommands: false };
  },
});
