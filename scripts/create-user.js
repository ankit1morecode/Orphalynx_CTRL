import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import { createAccount } from '../server/auth.js';
import { loadConfig } from '../server/config.js';
import { connectDatabase } from '../server/database.js';

const [, , username, role = 'ADMINISTRATOR'] = process.argv;
if (!username) {
  console.error('Usage: npm run user:create -- <username> [ADMINISTRATOR|AUDITOR|OPERATOR|VIEWER]');
  process.exit(1);
}

try {
  const password = randomBytes(24).toString('base64url');
  await connectDatabase(loadConfig().mongoUri);
  const account = await createAccount({ username, role, password });
  console.log(`Created ${account.username} (${account.role}). Save this generated password securely:\n${password}`);
} catch (error) {
  console.error(error.status === 409 ? error.message : 'Account creation failed. Check the role, username and MongoDB configuration.');
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
