import mongoose from 'mongoose';
import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { connectDatabase } from './database.js';
import { createMqttTelemetry } from './mqtt.js';
import { Command } from './operations.js';

let telemetry;
try {
  const config = loadConfig();
  await connectDatabase(config.mongoUri);
  await Command.init();
  telemetry = await createMqttTelemetry(config.mqtt);
  const server = createApp({ ...config, telemetry }).listen(config.port, config.host, () => {
    console.log(`Orphalynx.CTRL API listening on ${config.host}:${config.port} (MQTT mode: ${telemetry.mode})`);
  });
  server.on('error', async (error) => {
    console.error('API could not listen:', error.code);
    process.exitCode = 1;
    await telemetry.close();
    await mongoose.disconnect();
  });
  const stop = () => {
    server.close(async () => {
      await telemetry.close();
      await mongoose.disconnect();
    });
  };
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
} catch {
  console.error('Startup failed. Check application, MongoDB and MQTT configuration.');
  process.exitCode = 1;
  await telemetry?.close();
  await mongoose.disconnect();
}
