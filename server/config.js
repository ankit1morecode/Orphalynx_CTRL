import { z } from 'zod';

const environment = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  MONGO_URI: z.string().regex(/^mongodb(?:\+srv)?:\/\//).default('mongodb://127.0.0.1:27017/orphalynx'),
  APP_ORIGIN: z.url({ protocol: /^https?$/ }).default('http://localhost:5173'),
  BIND_HOST: z.string().default('127.0.0.1'),
  MQTT_URL: z.url({ protocol: /^mqtts$/ }).optional(),
  MQTT_USERNAME: z.string().min(1).optional(),
  MQTT_PASSWORD: z.string().min(1).optional(),
  MQTT_CA_FILE: z.string().min(1).optional(),
});

export function loadConfig(env = process.env) {
  const parsed = environment.safeParse(env);
  if (!parsed.success) {
    throw new Error(`Invalid server configuration (${parsed.error.issues.map(({ path }) => path.join('.')).join(', ')})`);
  }
  const { PORT, NODE_ENV, MONGO_URI, APP_ORIGIN, BIND_HOST, MQTT_URL, MQTT_USERNAME, MQTT_PASSWORD, MQTT_CA_FILE } = parsed.data;
  const origin = new URL(APP_ORIGIN);
  const production = NODE_ENV === 'production';
  if (origin.origin !== APP_ORIGIN || (production && origin.protocol !== 'https:')) {
    throw new Error('Set APP_ORIGIN to the exact browser origin, using HTTPS in production');
  }
  let mqtt;
  if (MQTT_URL) {
    const broker = new URL(MQTT_URL);
    if (!MQTT_USERNAME || !MQTT_PASSWORD || !MQTT_CA_FILE || broker.username || broker.password ||
      broker.search || broker.hash || (broker.pathname && broker.pathname !== '/')) {
      throw new Error('MQTT requires a broker URL, separate credentials and a CA certificate file');
    }
    mqtt = { url: broker.href, username: MQTT_USERNAME, password: MQTT_PASSWORD, caFile: MQTT_CA_FILE };
  }
  return { port: PORT, production, mongoUri: MONGO_URI, origin: origin.origin, host: BIND_HOST, mqtt };
}
