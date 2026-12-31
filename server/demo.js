const second = 1000;
const minute = 60 * second;
const ago = (now, ms) => new Date(now - ms).toISOString();
export const staleAfter = 30 * second;
export const offlineAfter = 90 * second;

export const nodes = [
  { id: 'CTRL-01', name: 'STM32 Controller', role: 'CONTROLLER', age: 3, state: 'Healthy', trust: 'Trusted', cpu: 18, heap: null, loss: null, address: null },
  { id: 'GW-01', name: 'ESP32 Gateway', role: 'GATEWAY', age: 2, state: 'Healthy', trust: 'Trusted', cpu: 25, heap: 182304, loss: 0.1, address: '192.0.2.10' },
  { id: 'PEER-01', name: 'ESP32 Peer 01', role: 'POLICE', age: 5, state: 'Healthy', trust: 'Trusted', cpu: 38, heap: 124112, loss: 0.3, address: '192.0.2.11' },
  { id: 'PEER-02', name: 'ESP32 Peer 02', role: 'OBSERVER', age: 7, state: 'Healthy', trust: 'Trusted', cpu: 22, heap: 172944, loss: 0.2, address: '192.0.2.12' },
  { id: 'PEER-03', name: 'ESP32 Peer 03', role: 'DECEPTION', age: 36, state: 'Degraded', trust: 'Trusted', cpu: 71, heap: 84116, loss: 4.2, address: '192.0.2.13' },
  { id: 'PEER-04', name: 'ESP32 Peer 04', role: 'RESERVE', age: 106, state: 'Unknown', trust: 'Unknown', cpu: null, heap: null, loss: null, address: '192.0.2.14' },
];
export const targetId = 'LAB-TARGET-01';

export function heartbeatStatus(age) {
  if (!Number.isFinite(age) || age < 0) return 'Unknown';
  if (age >= offlineAfter) return 'Offline';
  if (age >= staleAfter) return 'Stale';
  return 'Online';
}

export function continuityFromHeartbeat(age) {
  const state = heartbeatStatus(age);
  if (state === 'Unknown') return 'Unknown';
  return state === 'Online' ? 'Normal' : 'Suspected outage';
}

export const evidence = [
  { id: 'EV-301', origin: 'PEER-02', reporter: 'PEER-02', parents: [], acquisition: 'Local interface A', sequence: 41, classification: 'Original', confidence: 'High', checked: true, offset: 22 },
  { id: 'EV-302', origin: 'PEER-02', reporter: 'PEER-01', parents: ['EV-301'], acquisition: 'Peer relay', sequence: 42, classification: 'Relayed', confidence: 'Medium', checked: true, offset: 21 },
  { id: 'EV-303', origin: 'PEER-03', reporter: 'PEER-03', parents: [], acquisition: 'Decoy interface B', sequence: 43, classification: 'Original', confidence: 'Medium', checked: true, offset: 20 },
  { id: 'EV-304', origin: null, reporter: 'PEER-01', parents: ['EV-MISSING'], acquisition: null, sequence: 44, classification: 'Unknown', confidence: 'Unavailable', checked: false, offset: 19 },
];

export function summarizeLineage(records) {
  const byId = new Map(records.map((item) => [item.id, item]));
  function sources(id, ancestors = new Set()) {
    const item = byId.get(id);
    if (!item?.checked || ancestors.has(id)) return null;
    if (!item.parents.length) {
      return item.classification === 'Original' && item.origin && item.acquisition ? [id] : null;
    }
    const next = new Set(ancestors).add(id);
    const inherited = item.parents.map((parent) => sources(parent, next));
    return inherited.some((roots) => roots === null) ? null : [...new Set(inherited.flat())];
  }
  const lineage = records.map((item) => ({ ...item, roots: sources(item.id) }));
  const roots = new Set(lineage.flatMap((item) => item.roots ?? []));
  const independentOrigins = new Set([...roots].map((id) => byId.get(id).origin)).size;
  return { lineage, independentOrigins };
}

export const incidents = [
  { id: 'INC-1042', title: 'Unusual traffic burst', detail: 'Synthetic burst reported from two monitored interfaces.', severity: 'High', state: 'Corroborated', source: 'PEER-02', target: targetId, evidence: ['EV-301', 'EV-302', 'EV-303', 'EV-304'], offset: 22 },
  { id: 'INC-1041', title: 'Peer heartbeat delay', detail: 'Heartbeat delivery exceeded the synthetic freshness window.', severity: 'Medium', state: 'Investigating', source: 'PEER-03', target: 'PEER-03', evidence: [], offset: 35 },
  { id: 'INC-1039', title: 'Gateway interface restored', detail: 'The simulated gateway resumed sending status updates.', severity: 'Low', state: 'Resolved', source: 'GW-01', target: 'GW-01', evidence: [], offset: 49 },
];

const eventTemplates = [
  { id: 'EVT-602', title: 'Incident corroborated', detail: 'Two independent sources', type: 'Incident', source: 'PEER-02', target: targetId, incident: 'INC-1042', result: 'Corroborated', offset: 2 },
  { id: 'EVT-601', title: 'Peer telemetry delayed', detail: 'Peer 03 exceeded the freshness window', type: 'Health', source: 'PEER-03', target: 'PEER-03', incident: 'INC-1041', result: 'Stale', offset: 5 },
  { id: 'EVT-600', title: 'Authority epoch confirmed', detail: 'Controller reported epoch 7', type: 'Authority', source: 'CTRL-01', target: 'PEER-01', incident: null, result: 'Reported', offset: 9 },
  { id: 'EVT-599', title: 'Relayed evidence grouped', detail: 'A shared origin was identified', type: 'Evidence', source: 'PEER-01', target: 'PEER-02', incident: 'INC-1042', result: 'Grouped', offset: 15 },
  { id: 'EVT-598', title: 'Isolation feedback received', detail: 'Historical training scenario', type: 'Quarantine', source: 'LAB-ENFORCER', target: targetId, incident: 'INC-1042', result: 'Verified', offset: 25 },
];

const metricSamples = [
  [23, 12, 111], [26, 17, 103], [24, 14, 105], [32, 18, 101], [34, 22, 106], [29, 19, 110],
  [42, 21, 119], [41, 27, 133], [54, 31, 142], [47, 29, 138], [44, 25, 129], [49, 23, 126],
  [63, 26, 122], [57, 23, 130], [50, 20, 139], [59, 24, 144], [53, 22, 151], [58, 25, 146],
];

export function demoEvents() {
  const now = Date.UTC(2026, 0, 15, 9, 40);
  return eventTemplates.map((event) => ({
    ...event, time: ago(now, event.offset * minute), epoch: 7, actor: event.source,
    integrity: 'Not checked', mode: 'DEMO',
  }));
}

export function demoSnapshot(now = Date.now()) {
  const inventory = nodes.map(({ age, state, ...node }) => {
    const status = heartbeatStatus(age * second);
    return {
      ...node, status, health: status === 'Online' ? state : 'Unknown',
      lastHeartbeat: ago(now, age * second), heartbeatAge: age,
      firmware: status === 'Online' ? 'demo-0.1' : null,
      uptime: status === 'Online' ? 924 * second : null,
    };
  });
  const lineage = summarizeLineage(evidence);
  return {
    mode: 'DEMO', updatedAt: new Date(now).toISOString(), state: 'Degraded',
    stateReason: 'Peer 03 telemetry is stale and Peer 04 is offline in the synthetic scenario.',
    broker: 'Disabled', epoch: 7, authority: 'Central authority',
    currentDefender: 'PEER-01', assignmentExpiresAt: ago(now, -18 * minute),
    gatewayLinks: { wifi: 'Online', uart: 'Online', mqtt: 'Disabled' },
    nodes: inventory,
    incidents: incidents.map((item) => ({ ...item, time: ago(now, item.offset * minute) })),
    evidence: lineage.lineage.map((item) => ({ ...item, time: ago(now, item.offset * minute), digest: null })),
    independentOrigins: lineage.independentOrigins,
    events: demoEvents(),
    continuity: { state: continuityFromHeartbeat(inventory[0].heartbeatAge * second), quorum: null, segment: null, eligible: [], permissions: [], reconciliation: 'Not required' },
    migration: { id: 'MIG-007', from: 'PEER-01', candidate: 'PEER-02', step: 3, epoch: 7, status: 'Validating', leadTime: null },
    quarantine: { target: targetId, current: 'Requested', controller: 'Unavailable', historic: 'Verified', segment: 'Training segment' },
    recovery: { target: targetId, current: 'Awaiting assessment', environment: 'Unavailable', configuration: 'Unavailable', tests: [], approval: 'Pending' },
    deception: [{ id: 'DEC-01', service: 'Synthetic device service', reporter: 'PEER-03', count: 3, integrity: 'Not checked', evidence: ['EV-303'], time: ago(now, 20 * minute) }],
    metrics: metricSamples.map(([cpu, lossTenths, heap], index) => ({
      time: ago(now, (metricSamples.length - index - 1) * 5 * minute),
      cpu, loss: lossTenths / 10, heap, latency: 14 + (index * 7) % 13,
    })),
  };
}
