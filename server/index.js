import mongoose from 'mongoose';
import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { connectDatabase } from './database.js';
import { Command } from './operations.js';

try {
  const config = loadConfig();
  await connectDatabase(config.mongoUri);
  await Command.init();
  const server = createApp(config).listen(config.port, config.host, () => {
    console.log(`Orphalynx.CTRL DEMO API listening on ${config.host}:${config.port}`);
  });
  server.on('error', async (error) => {
    console.error('API could not listen:', error.code);
    process.exitCode = 1;
    await mongoose.disconnect();
  });
  const stop = () => {
    server.close(async () => {
      await mongoose.disconnect();
    });
  };
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
} catch {
  console.error('Startup failed. Check APP_ORIGIN, PORT and the MongoDB connection.');
  process.exitCode = 1;
  await mongoose.disconnect();
}
