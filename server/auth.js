import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { roles, Session, User } from './database.js';

const deriveKey = promisify(scrypt);
const saltBytes = 16;
const keyBytes = 64;
const options = { N: 2 ** 17, r: 8, p: 1, maxmem: 160 * 1024 * 1024 };
const dummyHash = `${'00'.repeat(saltBytes)}:${'00'.repeat(keyBytes)}`;
const maxAge = 8 * 60 * 60 * 1000;
let passwordJobs = 0;

export const usernameSchema = z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9._-]{2,39}$/);
const passwordSchema = z.string().min(14).max(128);
const loginSchema = z.strictObject({ username: usernameSchema, password: passwordSchema });
const accountSchema = loginSchema.extend({ role: z.enum(roles) });

export function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

async function passwordKey(password, salt) {
  if (passwordJobs >= 2) throw httpError(503, 'Authentication is busy. Try again shortly.');
  passwordJobs += 1;
  try {
    return await deriveKey(password, salt, keyBytes, options);
  } finally {
    passwordJobs -= 1;
  }
}

export async function hashPassword(password) {
  const salt = randomBytes(saltBytes);
  const key = await passwordKey(passwordSchema.parse(password), salt);
  return `${salt.toString('hex')}:${key.toString('hex')}`;
}

export async function createAccount(input) {
  const { username, role, password } = accountSchema.parse(input);
  try {
    const { id } = await User.create({ username, role, passwordHash: await hashPassword(password) });
    return { id, username, role };
  } catch (error) {
    if (error.code === 11000) throw httpError(409, 'Username is already in use.');
    throw error;
  }
}

const digestToken = (token) => createHash('sha256').update(token).digest('hex');

function readToken(req, cookieName) {
  const cookie = req.headers.cookie?.split(';').map((item) => item.trim())
    .find((item) => item.startsWith(`${cookieName}=`));
  const token = cookie?.slice(cookieName.length + 1);
  return /^[a-f0-9]{64}$/.test(token ?? '') ? token : null;
}

export function requireRole(...allowed) {
  return (req, _res, next) => {
    if (!allowed.includes(req.user.role)) return next(httpError(403, 'Your role does not have access.'));
    next();
  };
}

export function authRoutes({ production }) {
  const router = Router();
  const cookieName = production ? '__Host-orx_session' : 'orx_session_dev';
  const cookieOptions = { httpOnly: true, secure: production, sameSite: 'strict', path: '/' };

  router.post('/login', rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    message: { error: 'Too many sign-in attempts. Try again later.' },
  }), async (req, res) => {
    const { username, password } = loginSchema.parse(req.body);
    const user = await User.findOne({ username }).select('+passwordHash').lean();
    const [salt, stored] = (user?.passwordHash ?? dummyHash).split(':');
    const key = await passwordKey(password, Buffer.from(salt, 'hex'));
    if (!timingSafeEqual(key, Buffer.from(stored, 'hex')) || !user) {
      throw httpError(401, 'Invalid username or password.');
    }
    const previous = readToken(req, cookieName);
    if (previous) await Session.deleteOne({ tokenHash: digestToken(previous) });
    const token = randomBytes(32).toString('hex');
    await Session.create({ tokenHash: digestToken(token), userId: user._id, expiresAt: Date.now() + maxAge });
    res.cookie(cookieName, token, { ...cookieOptions, maxAge });
    res.json({ user: { username, role: user.role } });
  });

  router.use(async (req, _res, next) => {
    const token = readToken(req, cookieName);
    if (!token) throw httpError(401, 'Sign in to continue.');
    const session = await Session.findOne({ tokenHash: digestToken(token), expiresAt: { $gt: new Date() } }).lean();
    if (!session) throw httpError(401, 'Sign in to continue.');
    const user = await User.findById(session.userId).lean();
    if (!user) throw httpError(401, 'Sign in to continue.');
    req.user = { id: user._id.toString(), username: user.username, role: user.role };
    req.sessionId = session._id;
    next();
  });

  router.get('/me', (req, res) => res.json({ user: req.user }));
  router.post('/logout', async (req, res) => {
    await Session.deleteOne({ _id: req.sessionId });
    res.clearCookie(cookieName, cookieOptions).sendStatus(204);
  });
  router.get('/users', requireRole('ADMINISTRATOR'), async (_req, res) => {
    const users = await User.find().sort({ username: 1 }).limit(100).select('username role createdAt').lean();
    res.json({ users });
  });
  router.post('/users', requireRole('ADMINISTRATOR'), async (req, res) => {
    res.status(201).json({ user: await createAccount(req.body) });
  });
  return router;
}
