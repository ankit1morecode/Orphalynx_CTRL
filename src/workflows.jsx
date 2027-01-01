import { useState } from 'react';
import { ArrowRight, GitFork, RadioTower, ShieldCheck } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { deviceName } from './device-names.js';
import { Badge, DataTable, Facts, Notice, Section, Steps, TextLink, fullTime, measure, pretty } from './ui.jsx';
import { incidentColumns } from './overview.jsx';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from './ui/accordion.jsx';

export function RequestButton({ work, action, target, secondary = false }) {
  const option = work.options.find((item) => item.action === action && item.targets.includes(target));
  if (!option) return null;
  return <button type="button" className={secondary ? 'button secondary' : 'button primary'} onClick={() => work.open(option, target)}>{option.label}</button>;
}

const nodeColumns = [
  ['id', 'Device', (node) => <Link className="cell-link" to={`/nodes?node=${node.id}`}><strong>{node.name}</strong><small>{node.id}</small></Link>],
  ['role', 'Role', (node) => pretty(node.role)],
  ['status', 'Connection', (node) => <Badge>{node.status}</Badge>],
  ['trust', 'Trust', (node) => <Badge>{node.trust}</Badge>],
  ['cpu', 'CPU', (node) => measure(node.cpu, '%')],
  ['heartbeatAge', 'Heartbeat age', (node) => measure(node.heartbeatAge, ' s')],
];

export function NodesPage({ data, work }) {
  const [params] = useSearchParams();
  const [filter, setFilter] = useState('');
  const selected = data.nodes.find((node) => node.id === params.get('node'));
  const shown = data.nodes.filter((node) => `${node.name} ${node.id} ${node.role} ${node.status}`.toLowerCase().includes(filter.toLowerCase().trim()));
  return <div className="page-stack">
    <Section title="Device inventory" description="Telemetry becomes stale after 30 seconds and offline after 90 seconds."
      action={<input type="search" aria-label="Search devices" placeholder="Search devices" value={filter} onChange={(event) => setFilter(event.target.value)} />}>
      <DataTable columns={nodeColumns} rows={shown} />
    </Section>
    {selected && <Section title={selected.name} description={selected.id} action={<RequestButton work={work} action="HEALTH_CHECK" target={selected.id} />}>
      {selected.status !== 'Online' && <Notice tone="warning">This device’s readings are stale or unavailable. Values below are the last reported synthetic samples.</Notice>}
      <Facts entries={[
        ['Connection', <Badge>{selected.status}</Badge>], ['Health', <Badge>{selected.health}</Badge>], ['Trust', <Badge>{selected.trust}</Badge>],
        ['Address', selected.address], ['Firmware', selected.firmware], ['Last heartbeat', fullTime(selected.lastHeartbeat)],
        ['CPU', measure(selected.cpu, '%')], ['Free heap', measure(selected.heap, ' bytes')], ['Uptime', measure(selected.uptime == null ? null : selected.uptime / 1000, ' s')],
        ['Packet loss', measure(selected.loss, '%')],
      ]} />
    </Section>}
  </div>;
}

export function IncidentsPage({ data, work }) {
  const [params] = useSearchParams();
  const [severity, setSeverity] = useState('');
  const selected = data.incidents.find((item) => item.id === params.get('record'));
  return <div className="page-stack">
    <Section title="Incident queue" description="Synthetic detections and investigation state."
      action={<select aria-label="Filter by severity" value={severity} onChange={(event) => setSeverity(event.target.value)}>
        <option value="">All severities</option>{['High', 'Medium', 'Low'].map((value) => <option key={value}>{value}</option>)}
      </select>}>
      <DataTable columns={incidentColumns} rows={data.incidents.filter((item) => !severity || item.severity === severity)} />
    </Section>
    {selected && <Section title={selected.title} description={selected.detail}
      action={<RequestButton work={work} action="INVESTIGATE" target={selected.id} />}>
      <Facts entries={[
        ['Record', selected.id], ['Reported by', deviceName(selected.source)], ['Target', deviceName(selected.target)], ['Detected', fullTime(selected.time)],
        ['Status', <Badge>{selected.state}</Badge>],
        ['Evidence', selected.evidence.length ? <TextLink to={`/evidence?record=${selected.evidence[0]}`}>{selected.evidence.length} records</TextLink> : 'Unavailable'],
      ]} />
    </Section>}
  </div>;
}

const evidenceColumns = [
  ['id', 'Record', (item) => <Link className="cell-link mono" to={`/evidence?record=${item.id}`}>{item.id}</Link>],
  ['classification', 'Classification', (item) => <Badge>{item.classification}</Badge>],
  ['origin', 'Origin'],
  ['reporter', 'Reporter'],
  ['roots', 'Source lineage', (item) => item.roots?.join(', ') ?? 'Unknown'],
  ['confidence', 'Confidence'],
];

export function EvidencePage({ data, work }) {
  const [params] = useSearchParams();
  const selected = data.evidence.find((item) => item.id === params.get('record')) ?? data.evidence[0];
  const roots = data.evidence.filter((item) => item.roots?.includes(item.id));
  return <div className="page-stack">
    <Section title="Dependency graph" description={`${data.independentOrigins} independent origins across ${data.evidence.length} reports. Arrows connect original observations to dependent reports.`}
      action={<RequestButton work={work} action="INDEPENDENT_OBSERVATION" target={selected.reporter} />}>
      <div className="lineage">
        {roots.map((root) => {
          const dependents = data.evidence.filter((item) => item.id !== root.id && item.roots?.includes(root.id));
          return <div className="lineage-row" key={root.id}>
            <Link className="lineage-node" to={`/evidence?record=${root.id}`}><GitFork size={18} /><span><strong>{root.id}</strong><small>{root.origin} · Original</small></span></Link>
            {dependents.map((item) => <div className="lineage-edge" key={item.id}><ArrowRight size={18} aria-label="Source for" />
              <Link className="lineage-node derived" to={`/evidence?record=${item.id}`}><span><strong>{item.id}</strong><small>{item.reporter} · {item.classification}</small></span></Link>
            </div>)}
          </div>;
        })}
        {data.evidence.filter((item) => !item.roots).map((item) => <div className="lineage-row" key={item.id}>
          <Link className="lineage-node unknown" to={`/evidence?record=${item.id}`}><GitFork size={18} /><span><strong>{item.id}</strong><small>Unknown ancestry</small></span></Link>
        </div>)}
      </div>
    </Section>
    <Section title="Evidence records"><DataTable rows={data.evidence} columns={evidenceColumns} /></Section>
    <Section title={`Record ${selected.id}`}>
      <Facts entries={[
        ['Origin', selected.origin], ['Reporting device', selected.reporter], ['Observed', fullTime(selected.time)],
        ['Parents', selected.parents.join(', ') || 'None'], ['Acquisition', selected.acquisition], ['Sequence', selected.sequence],
        ['Integrity digest', selected.digest], ['Corroborating origin', selected.roots?.join(', ') ?? 'Unknown'],
      ]} />
    </Section>
  </div>;
}

export function AuthorityPage({ data, work }) {
  const holders = data.nodes.filter(({ id }) => id.startsWith('PEER-')).map((node) => ({
    ...node, credential: node.trust === 'Trusted' ? 'Reported valid' : 'Unknown',
    assignment: node.id === data.currentDefender ? 'Active' : 'None',
  }));
  return <div className="page-stack">
    <Section title="Controller authority" description="Synthetic trust and authority records."
      action={<RequestButton work={work} action="REVIEW_AUTHORITY" target={data.currentDefender} />}>
      <Facts entries={[
        ['Policy authority', data.nodes[0].name], ['Status', <Badge>{data.nodes[0].status}</Badge>], ['Epoch', data.epoch],
        ['Police node', deviceName(data.currentDefender)], ['Scope', 'Demo incident coordination'], ['Assignment expires', fullTime(data.assignmentExpiresAt)],
      ]} />
    </Section>
    <Section title="Trust registry">
      <DataTable rows={holders} columns={[
        ['id', 'Device', (node) => <span title={node.id}>{node.name}</span>], ['trust', 'Trust', (node) => <Badge>{node.trust}</Badge>],
        ['credential', 'Trust credential'], ['assignment', 'Police assignment'], ['status', 'Connection', (node) => <Badge>{node.status}</Badge>],
      ]} />
    </Section>
    <Section title="Authority history">
      <DataTable rows={data.events.filter((event) => event.type === 'Authority')} columns={[
        ['title', 'Event'], ['source', 'Source'], ['target', 'Device'], ['epoch', 'Epoch'], ['time', 'Time', (event) => fullTime(event.time)],
      ]} />
    </Section>
  </div>;
}

export function MigrationPage({ data, work }) {
  const { migration } = data;
  return <div className="page-grid">
    <Section title="Migration timeline" description={`Training case ${migration.id}`} action={<Badge>{migration.status}</Badge>} className="span-wide">
      <Steps labels={['Detect degradation', 'Select candidate', 'Prepare checkpoint', 'Validate readiness', 'Authorise transfer', 'Commit assignment', 'Verify continuity']} active={migration.step} />
    </Section>
    <Section title="Candidate assessment">
      <Facts entries={[
        ['Active police node', deviceName(migration.from)], ['Candidate', deviceName(migration.candidate)], ['Current epoch', migration.epoch],
        ['Candidate CPU', measure(data.nodes.find(({ id }) => id === migration.candidate)?.cpu, '%')],
        ['Warning lead time', migration.leadTime], ['Commit confirmation', 'Pending'],
      ]} />
      <div className="panel-body actions"><RequestButton work={work} action="EVALUATE_MIGRATION" target={migration.candidate} /></div>
    </Section>
  </div>;
}

export function ContinuityPage({ data }) {
  const [interruption, setInterruption] = useState(false);
  return <div className="page-stack">
    <Section title="Continuity state" description="Select a synthetic heartbeat interruption to review the verification boundary."
      action={<button className="button secondary" type="button" aria-pressed={interruption} onClick={() => setInterruption(!interruption)}>{interruption ? 'Reset scenario' : 'Preview heartbeat interruption'}</button>}>
      {interruption && <Notice tone="warning">Controller heartbeat timed out. Peer and path corroboration is pending.</Notice>}
      <Facts entries={[
        ['State', <Badge tone={interruption ? 'amber' : 'green'}>{interruption ? 'Suspected outage' : data.continuity.state}</Badge>],
        ['Controller heartbeat', interruption ? 'Timed out in preview' : fullTime(data.nodes[0].lastHeartbeat)], ['Epoch', data.epoch],
        ['Peer corroboration', interruption ? 'Pending' : 'Not required'], ['Emergency permissions', 'None'], ['Reconciliation', data.continuity.reconciliation],
      ]} />
    </Section>
    <Section title="Verification stages">
      <Steps labels={['Normal operation', 'Suspected outage', 'Verify paths and peers', 'Evaluate bounded continuity', 'Reconcile authority']} active={interruption ? 1 : 0} />
    </Section>
  </div>;
}

export function DeceptionPage({ data }) {
  return <div className="page-stack">
    <Notice>Deception records use synthetic interactions from an isolated training scenario.</Notice>
    <Section title="Decoy services" action={<RadioTower size={18} aria-hidden="true" />}>
      <DataTable rows={data.deception} columns={[
        ['id', 'Decoy'], ['service', 'Service'], ['reporter', 'Reporter'], ['count', 'Interactions'], ['integrity', 'Integrity'],
        ['evidence', 'Evidence', (item) => <TextLink to={`/evidence?record=${item.evidence[0]}`}>{item.evidence[0]}</TextLink>],
        ['time', 'Last interaction', (item) => fullTime(item.time)],
      ]} />
    </Section>
  </div>;
}

export function QuarantinePage({ data, work }) {
  const { quarantine } = data;
  return <div className="page-grid">
    <Section title="Isolation workflow" description={`Target ${quarantine.target}`} action={<Badge>{quarantine.current}</Badge>} className="span-wide">
      <Steps labels={['Requested', 'Authorised', 'Applied', 'Independently verified']} active={0} />
      <div className="panel-body actions"><RequestButton work={work} action="REVIEW_ISOLATION" target={quarantine.target} /></div>
    </Section>
    <Section title="Enforcement feedback">
      <Facts entries={[
        ['Segment', quarantine.segment], ['Live controller', quarantine.controller], ['Current isolation feedback', 'Unavailable'],
        ['Historical demo case', <Badge>{quarantine.historic}</Badge>], ['Release approval', 'Required separately'],
      ]} />
    </Section>
  </div>;
}

export function RecoveryPage({ data, work }) {
  const { recovery } = data;
  return <div className="page-grid">
    <Section title="Rehabilitation stages" description={`Target ${recovery.target}`} className="span-wide">
      <Steps labels={['Assess recovery environment', 'Restore known-good configuration', 'Run behavioural checks', 'Reassess trust', 'Request reintegration']} active={0} />
      <div className="panel-body actions"><RequestButton work={work} action="REVIEW_RECOVERY" target={recovery.target} /></div>
    </Section>
    <Section title="Recovery checks" action={<ShieldCheck size={19} aria-hidden="true" />}>
      <Accordion type="single" collapsible defaultValue="environment">
        <AccordionItem value="environment"><AccordionTrigger>Trusted environment</AccordionTrigger>
          <AccordionContent>Availability: {recovery.environment}. The synthetic case is {recovery.current.toLowerCase()}.</AccordionContent></AccordionItem>
        <AccordionItem value="configuration"><AccordionTrigger>Known-good configuration</AccordionTrigger>
          <AccordionContent>Configuration status: {recovery.configuration}. Behavioural tests have not reported a result.</AccordionContent></AccordionItem>
        <AccordionItem value="reintegration"><AccordionTrigger>Reintegration decision</AccordionTrigger>
          <AccordionContent>Approval: {recovery.approval}. Release requires a separate policy decision.</AccordionContent></AccordionItem>
      </Accordion>
    </Section>
  </div>;
}
