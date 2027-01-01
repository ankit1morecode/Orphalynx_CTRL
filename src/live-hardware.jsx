import { useEffect, useState } from 'react';
import { api } from './api.js';
import { deviceName } from './device-names.js';
import { Badge, DataTable, Notice, Section, Updated, fullTime, measure } from './ui.jsx';

const columns = [
  ['deviceId', 'Device', ({ deviceId }) => {
    const name = deviceName(deviceId);
    return <span className="cell-link">
      <strong>{name}</strong>
      {name !== deviceId && <small className="mono">{deviceId}</small>}
    </span>;
  }],
  ['freshness', 'Freshness', (device) => <Badge>{device.freshness}</Badge>],
  ['freeHeapBytes', 'Free heap', (device) => measure(device.freeHeapBytes, ' bytes')],
  ['uptimeMs', 'Uptime', (device) => measure(device.uptimeMs == null ? null : Math.floor(device.uptimeMs / 1000), ' s')],
  ['cpuPercent', 'CPU', (device) => measure(device.cpuPercent, '%')],
  ['packetLossPercent', 'Packet loss', (device) => measure(device.packetLossPercent, '%')],
  ['observedAt', 'Device timestamp', (device) => fullTime(device.observedAt)],
  ['receivedAt', 'Received by API', (device) => fullTime(device.receivedAt)],
];

export function LiveHardwarePage({ refresh }) {
  const [snapshot, setSnapshot] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    let timer;
    const poll = async () => {
      try {
        setSnapshot(await api('/live/telemetry', { signal: controller.signal }));
        setError('');
      } catch (reason) {
        if (!controller.signal.aborted) setError(reason.message);
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(poll, 3000);
      }
    };
    poll();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [refresh]);

  const available = snapshot?.receivesTelemetry && !error;
  const readings = (snapshot?.readings ?? []).map((reading) => ({
    ...reading, id: reading.deviceId, freshness: available ? reading.freshness : 'Unknown',
  }));
  const status = error ? 'Unavailable' : snapshot?.connection ?? 'Connecting';
  return <div className="page-stack">
    {error && <Notice tone="error">{error} Previously received readings may be stale.</Notice>}
    <Section title="MQTT telemetry" description="Latest hardware readings. Freshness is checked against the device timestamp."
      action={<Badge tone={available ? 'green' : 'neutral'}>{status}</Badge>}>
      <DataTable columns={columns} rows={readings} empty={available
        ? 'Waiting for a gateway to publish its first reading.'
        : 'The broker subscription is unavailable.'} />
      {snapshot && <div className="panel-body"><Updated data={snapshot} /></div>}
    </Section>
    <Notice>Publish gateway readings on <code>orx/nodes/&lt;device-id&gt;/telemetry</code>. The dashboard subscribes with read-only access.</Notice>
  </div>;
}
