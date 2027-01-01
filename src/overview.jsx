import { lazy, Suspense, useState } from 'react';
import { Activity, Box, ChevronRight, CircleDot, Cpu, Network, RadioTower, Shield, Signal, TriangleAlert, Workflow } from 'lucide-react';
import { Link } from 'react-router';
import { deviceName } from './device-names.js';
import { Badge, DataTable, Facts, Section, TextLink, fullTime, pretty, utcTime } from './ui.jsx';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs.jsx';

export const incidentColumns = [
  ['id', 'Incident', (item) => <Link className="cell-link" to={`/incidents?record=${item.id}`}><strong>{item.title}</strong><small>{item.id}</small></Link>],
  ['severity', 'Severity', (item) => <Badge>{item.severity}</Badge>],
  ['state', 'Status', (item) => <Badge>{item.state}</Badge>],
  ['source', 'Source', (item) => <span title={item.source}>{deviceName(item.source)}</span>],
  ['time', 'Detected (UTC)', (item) => utcTime(item.time)],
];

const Chart = lazy(() => import('./chart.jsx'));

export function TelemetryChart(props) {
  return <Suspense fallback={<div className="chart-area panel-body muted" role="status">Loading chart…</div>}>
    <Chart {...props} />
  </Suspense>;
}

export function Topology({ data, compact = false }) {
  const [selected, setSelected] = useState(data.nodes[0].id);
  const [controller, gateway, ...peers] = data.nodes;
  const current = data.nodes.find((node) => node.id === selected);
  const nodeButton = (node, Icon) => <button type="button" key={node.id} className={`topo-node ${selected === node.id ? 'selected' : ''}`}
    aria-pressed={selected === node.id} onClick={() => setSelected(node.id)}>
    <span className={`topo-icon ${node.status.toLowerCase()}`}><Icon size={16} aria-hidden="true" /></span>
    <strong>{node.name}</strong><span className="topo-role">{pretty(node.role)}</span>
    <span className={`topo-status ${node.status.toLowerCase()}`}>{node.status}</span>
  </button>;
  return <>
    <div className={`topology ${compact ? 'compact' : ''}`}>
      <div className="topo-parent">{nodeButton(controller, Cpu)}</div>
      <div className="topo-stem" />
      <div className="topo-parent">{nodeButton(gateway, RadioTower)}</div>
      <div className="topo-branch" />
      <div className="topo-peers">{peers.map((peer) => nodeButton(peer, Box))}</div>
    </div>
    <div className="topo-footer"><span><CircleDot size={13} /> {current.name} · {current.status}</span>
      <TextLink to={`/nodes?node=${current.id}`}>Node details</TextLink>
    </div>
  </>;
}

export function NetworkPage({ data }) {
  const gateway = data.nodes.find(({ role }) => role === 'GATEWAY');
  return <div className="page-grid">
    <Section title="Device topology" description="Select a device to inspect its status." className="span-wide"><Topology data={data} /></Section>
    <Section title={`${gateway?.name ?? 'Gateway'} links`}><Facts entries={[
      ['Wi-Fi', <Badge>{data.gatewayLinks.wifi}</Badge>], ['UART to controller', <Badge>{data.gatewayLinks.uart}</Badge>],
      ['MQTT broker', <Badge>{data.gatewayLinks.mqtt}</Badge>], ['Test target', 'Simulated'],
      ['Deception service', 'Simulated'], ['Independent enforcement', 'Unavailable'],
    ]} /></Section>
  </div>;
}

function Metric({ icon: Icon, title, value, detail, tone = 'blue', extra, to }) {
  return <Link to={to} className="panel metric" data-tone={tone}>
    <span className="metric-top"><span className="metric-icon"><Icon size={18} aria-hidden="true" /></span><ChevronRight size={15} aria-hidden="true" /></span>
    <span className="metric-title">{title}</span>
    <span className="metric-value">{value}{extra && <small>{extra}</small>}</span>
    <span className="metric-detail">{detail}</span>
  </Link>;
}

export function Overview({ data }) {
  const peerNodes = data.nodes.filter(({ id }) => id.startsWith('PEER-'));
  const online = peerNodes.filter(({ status }) => status === 'Online').length;
  const stale = peerNodes.filter(({ status }) => status === 'Stale').length;
  const offline = peerNodes.filter(({ status }) => status === 'Offline').length;
  const active = data.incidents.filter(({ state }) => state !== 'Resolved');
  const deviceIssues = peerNodes.filter(({ status }) => ['Stale', 'Offline'].includes(status))
    .map(({ name, status }) => `${name} is ${status.toLowerCase()}`).join(' · ');
  return <>
    <div className="metrics">
      <Metric icon={Activity} title="System state" value={data.state} detail={deviceIssues || data.stateReason} tone="amber" to="/topology" />
      <Metric icon={Shield} title="Central authority" value={data.nodes[0].status} detail={`Epoch ${data.epoch} · ${data.nodes[0].name}`} tone="green" to="/authority" />
      <Metric icon={Network} title="Peers online" value={online} extra={` / ${peerNodes.length}`} detail={`${stale} stale · ${offline} offline`} to="/nodes" />
      <Metric icon={TriangleAlert} title="Active incidents" value={active.length} detail={`${active.filter(({ severity }) => severity === 'High').length} high severity`} tone="purple" to="/incidents" />
    </div>
    <div className="overview-middle">
      <Section title="Network topology" description="Controller, gateway and peer devices" action={<TextLink to="/topology">Expand</TextLink>} className="overview-topology">
        <Topology data={data} compact />
      </Section>
      <Section title="Telemetry history" description="Synthetic samples · last 90 min" action={<TextLink to="/analytics">Analytics</TextLink>} className="overview-telemetry">
        <Tabs defaultValue="devices">
          <TabsList aria-label="Telemetry view">
            <TabsTrigger value="devices"><Cpu size={15} aria-hidden="true" />Device metrics</TabsTrigger>
            <TabsTrigger value="link"><Signal size={15} aria-hidden="true" />Link quality</TabsTrigger>
          </TabsList>
          <TabsContent value="devices"><TelemetryChart samples={data.metrics} showLatest /></TabsContent>
          <TabsContent value="link"><TelemetryChart samples={data.metrics} fields={['loss', 'latency']} showLatest /></TabsContent>
        </Tabs>
      </Section>
    </div>
    <div className="overview-bottom">
      <Section title="Recent incidents" description="Detection and response status" action={<TextLink to="/incidents">All incidents</TextLink>}>
        <DataTable columns={incidentColumns} rows={data.incidents} />
      </Section>
      <Section title="Recent activity" description="Demo event stream">
        <ul className="event-list">{data.events.slice(0, 3).map((event) => <li key={event.id}>
          <span className="event-icon"><Workflow size={15} /></span>
          <div><strong>{event.title}</strong><small>{event.detail}</small></div>
          <time dateTime={event.time} title={fullTime(event.time)}>{utcTime(event.time).slice(0, 5)}</time>
        </li>)}</ul>
      </Section>
    </div>
    <div className="overview-footer"><span>Police assignment <strong>{deviceName(data.currentDefender)}</strong></span><span>Gateway Wi-Fi <strong>{data.gatewayLinks.wifi}</strong></span><span>Verified active quarantine <strong>0</strong></span></div>
  </>;
}
