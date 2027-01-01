import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import mongoose, { Schema } from 'mongoose';
import { z } from 'zod';
import { httpError, requireRole } from './auth.js';
import { demoEvents, demoSnapshot, incidents, nodes, targetId } from './demo.js';
import { liveTelemetry } from './telemetry.js';

const peers = nodes.filter(({ id }) => id.startsWith('PEER-')).map(({ id }) => id);
const administrator = ['ADMINISTRATOR'];
const operators = ['OPERATOR', ...administrator];
const ledgerReaders = ['AUDITOR', ...administrator];
const workflows = {
  HEALTH_CHECK: { label: 'Request health check', roles: operators, targets: nodes.map(({ id }) => id) },
  INVESTIGATE: { label: 'Open investigation', roles: operators, targets: incidents.map(({ id }) => id) },
  INDEPENDENT_OBSERVATION: { label: 'Request independent observation', roles: operators, targets: peers },
  REVIEW_AUTHORITY: { label: 'Request authority review', roles: administrator, targets: peers },
  EVALUATE_MIGRATION: { label: 'Request migration evaluation', roles: administrator, targets: peers },
  REVIEW_ISOLATION: { label: 'Request isolation review', roles: administrator, targets: [targetId] },
  REVIEW_RECOVERY: { label: 'Request recovery assessment', roles: administrator, targets: [targetId] },
};

const commandInput = z.strictObject({
  requestKey: z.uuid(),
  action: z.enum(Object.keys(workflows)),
  target: z.string().min(1).max(40),
  reason: z.string().trim().min(5).max(240),
});

const commands = new Schema({
  id: { type: String, required: true, unique: true },
  requestKey: { type: String, required: true },
  action: { type: String, required: true, enum: Object.keys(workflows) },
  target: { type: String, required: true },
  reason: { type: String, required: true },
  actor: { type: String, required: true },
  actorId: { type: String, required: true },
  issuedAt: { type: Date, required: true, index: true },
  expiresAt: { type: Date, required: true },
}, { versionKey: false, id: false });
commands.index({ actorId: 1, requestKey: 1 }, { unique: true });
commands.index({ actorId: 1, issuedAt: -1 });
export const Command = mongoose.model('Command', commands);

export function simulatedHistory(command, now = Date.now()) {
  const invalidTarget = command.target === 'PEER-04';
  const start = new Date(command.issuedAt).getTime();
  const end = new Date(command.expiresAt).getTime();
  const planned = [
    [0, 'RECEIVED', 'Request recorded by the console.'],
    [2500, 'VALIDATING', 'Simulator checking scenario eligibility.'],
    [5000, invalidTarget ? 'REJECTED' : 'ACCEPTED', invalidTarget ? 'The synthetic peer is offline.' : 'Accepted by the simulator.'],
  ];
  if (!invalidTarget) {
    planned.push([8000, 'COMPLETED', 'Simulator recorded the result for this training request.']);
  }
  const expiryBeforeResult = start + planned.at(-1)[0] >= end;
  const steps = planned.filter(([offset]) => start + offset < end);
  if (expiryBeforeResult) steps.push([end - start, 'EXPIRED', 'The request expired before the simulated result.']);
  return steps.filter(([offset]) => start + offset <= now).map(([offset, status, detail]) => ({
    time: new Date(start + offset).toISOString(), status, detail,
  }));
}

function receipt(command, now) {
  const history = simulatedHistory(command, now);
  return {
    id: command.id, action: command.action, label: workflows[command.action].label, target: command.target,
    reason: command.reason, actor: command.actor, issuedAt: command.issuedAt, expiresAt: command.expiresAt,
    status: history.at(-1)?.status ?? 'RECEIVED', history, mode: 'DEMO',
  };
}

function requestEvents(commands, now) {
  return commands.flatMap((command) => simulatedHistory(command, now).map((step) => ({
    id: `${command.id}:${step.status}`, title: workflows[command.action].label, detail: step.detail,
    type: 'Request', source: 'DEMO-SIMULATOR', target: command.target,
    incident: command.action === 'INVESTIGATE' ? command.target : null,
    actor: command.actor, time: step.time, epoch: null, result: step.status, integrity: 'Not checked', mode: 'DEMO',
  })));
}

const ledgerQuery = z.strictObject({
  q: z.string().trim().max(100).optional(),
  type: z.enum(['Incident', 'Health', 'Authority', 'Evidence', 'Quarantine', 'Request']).optional(),
  node: z.string().trim().max(40).optional(),
  incident: z.string().trim().max(40).optional(),
  epoch: z.coerce.number().int().nonnegative().optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  format: z.enum(['csv', 'json']).optional(),
});
const csvFields = ['id', 'time', 'type', 'title', 'source', 'target', 'incident', 'epoch', 'actor', 'result', 'integrity', 'mode', 'detail'];

export function csvValue(value) {
  const plain = String(value ?? '');
  const safe = /^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/.test(plain) ? `'${plain}` : plain;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function operationsRoutes(telemetry = liveTelemetry) {
  const router = Router();
  router.get('/snapshot', (_req, res) => res.json({ ...demoSnapshot(), live: telemetry.status() }));
  router.get('/live/telemetry', async (_req, res) => res.json(await telemetry.snapshot()));
  router.get('/request-options', (req, res) => {
    const options = Object.entries(workflows).filter(([, item]) => item.roles.includes(req.user.role))
      .map(([action, { label, targets }]) => ({ action, label, targets }));
    res.json({ options });
  });

  router.get('/requests', requireRole(...operators), async (req, res) => {
    const commands = await Command.find({ actorId: req.user.id }).sort({ issuedAt: -1 }).limit(50).lean();
    const now = Date.now();
    res.json({ requests: commands.map((command) => receipt(command, now)) });
  });
  router.post('/requests', requireRole(...operators), rateLimit({
    windowMs: 60_000, limit: 30, standardHeaders: 'draft-8', legacyHeaders: false,
    keyGenerator: (req) => req.user.id,
    message: { error: 'Too many requests. Try again in a minute.' },
  }), async (req, res) => {
    const { requestKey, action, target, reason } = commandInput.parse(req.body);
    const workflow = workflows[action];
    if (!workflow.roles.includes(req.user.role)) throw httpError(403, 'Your role does not have access to this request.');
    if (!workflow.targets.includes(target)) throw httpError(422, 'This request is unavailable for the selected target.');
    const key = { actorId: req.user.id, requestKey };
    const issuedAt = new Date();
    const fields = {
      ...key, id: randomUUID(), action, target, reason, actor: req.user.username, issuedAt,
      expiresAt: new Date(issuedAt.getTime() + 30_000),
    };
    let command;
    try {
      command = (await Command.create(fields)).toObject();
    } catch (error) {
      if (error.code !== 11000) throw error;
      command = await Command.findOne(key).lean();
      if (!command) throw error;
      if (command.action !== action || command.target !== target || command.reason !== reason) {
        throw httpError(409, 'This request key was already used for a different operation.');
      }
    }
    return res.status(command.id === fields.id ? 201 : 200).json({ request: receipt(command, Date.now()) });
  });

  router.get('/ledger', requireRole(...ledgerReaders), async (req, res) => {
    const query = ledgerQuery.parse(req.query);
    if (query.from && query.to && query.from > query.to) throw httpError(422, 'Start date must precede the end date.');
    const commands = await Command.find().sort({ issuedAt: -1 }).limit(500).lean();
    const q = query.q?.toLowerCase();
    const events = [...demoEvents(), ...requestEvents(commands, Date.now())].filter((event) => {
      const day = event.time.slice(0, 10);
      return (!query.type || event.type === query.type)
        && (!q || csvFields.some((key) => String(event[key] ?? '').toLowerCase().includes(q)))
        && (!query.node || event.source === query.node || event.target === query.node)
        && (!query.incident || event.incident === query.incident)
        && (query.epoch === undefined || query.epoch === event.epoch)
        && (!query.from || day >= query.from) && (!query.to || day <= query.to);
    }).sort((a, b) => b.time.localeCompare(a.time));
    if (query.format === 'csv') {
      const data = [csvFields.join(','), ...events.map((event) => csvFields.map((key) => csvValue(event[key])).join(','))].join('\r\n');
      return res.attachment('orphalynx-demo-ledger.csv').type('text/csv').send(data);
    }
    if (query.format === 'json') res.attachment('orphalynx-demo-ledger.json');
    res.json({ events, mode: 'DEMO', requestWindow: 500 });
  });
  return router;
}
