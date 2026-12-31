import { useEffect, useState } from 'react';
import { Download, Plus } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { api } from './api.js';
import { Badge, DataTable, Facts, Notice, Section, fullTime, pretty } from './ui.jsx';
import { TelemetryChart } from './overview.jsx';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from './ui/accordion.jsx';

const ledgerColumns = [
  ['title', 'Event', (event) => <span className="cell-link"><strong>{event.title}</strong><small>{event.detail}</small></span>],
  ['time', 'Time', (event) => fullTime(event.time)],
  ['source', 'Source'],
  ['actor', 'Actor'],
  ['target', 'Target'],
  ['result', 'Result', (event) => <Badge>{pretty(event.result)}</Badge>],
  ['epoch', 'Epoch', (event) => event.epoch ?? '—'],
  ['integrity', 'Integrity'],
];

export function LedgerPage() {
  const [filter, setFilter] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    api(`/ledger?${filter}`, { signal: controller.signal }).then(setResult).catch((reason) => {
      if (!controller.signal.aborted) setError(reason.message);
    });
    return () => controller.abort();
  }, [filter, refresh]);
  function submit(event) {
    event.preventDefault();
    const values = Array.from(new FormData(event.currentTarget)).filter(([, value]) => value.trim());
    setResult(null);
    setError('');
    setFilter(new URLSearchParams(values).toString());
    setRefresh((value) => value + 1);
  }
  const exportUrl = (format) => {
    const query = new URLSearchParams(filter);
    query.set('format', format);
    return `/api/ledger?${query}`;
  };
  return <div className="page-stack">
    <Section title="Event filters" description="Filter the seeded events and the most recent 500 demo requests.">
      <form className="form-grid panel-body" onSubmit={submit}>
        <label>Search<input name="q" type="search" placeholder="Event, actor or target" maxLength={100} /></label>
        <label>Event type<select name="type"><option value="">All types</option>{['Incident', 'Health', 'Authority', 'Evidence', 'Quarantine', 'Request'].map((type) => <option key={type}>{type}</option>)}</select></label>
        <label>Device<input name="node" placeholder="PEER-01" maxLength={40} /></label>
        <label>Incident<input name="incident" placeholder="INC-1042" maxLength={40} /></label>
        <label>Authority epoch<input name="epoch" type="number" min="0" /></label>
        <label>From UTC date<input name="from" type="date" /></label>
        <label>Through UTC date<input name="to" type="date" /></label>
        <div className="form-actions"><button className="button primary" type="submit">Apply filters</button></div>
      </form>
    </Section>
    <Section title="Event ledger" description={result ? `${result.events.length} records · Integrity not checked` : 'Integrity not checked'}
      action={result && <div className="actions"><a className="button secondary" href={exportUrl('csv')} download><Download size={15} />CSV</a>
        <a className="button secondary" href={exportUrl('json')} download><Download size={15} />JSON</a></div>}>
      {error ? <Notice tone="error">{error}</Notice> : result ? <DataTable columns={ledgerColumns} rows={result.events} /> : <p className="panel-body muted">Loading ledger…</p>}
    </Section>
  </div>;
}

export function AnalyticsPage({ data }) {
  return <div className="page-stack">
    <div className="overview-middle analytics-charts">
      <Section title="Resource utilisation" description="Synthetic CPU and free-heap samples"><TelemetryChart samples={data.metrics} /></Section>
      <Section title="Link performance" description="Synthetic packet loss and heartbeat latency"><TelemetryChart samples={data.metrics} fields={['loss', 'latency']} /></Section>
    </div>
    <Section title="Performance indicators" description="Live measurement is unavailable.">
      <Facts entries={[
        ['Detection to containment', 'Unavailable'], ['Authority handover duration', 'Unavailable'], ['Continuity gap', 'Unavailable'],
        ['Migration lead time', 'Unavailable'], ['False containment rate', 'Unavailable'], ['Energy use', 'Unavailable'],
      ]} />
    </Section>
    <Section title="Latest sample values"><DataTable rows={data.metrics.slice(-6).reverse().map((item) => ({ ...item, id: item.time }))} columns={[
      ['time', 'Time', (item) => fullTime(item.time)], ['cpu', 'CPU (%)'], ['heap', 'Free heap (KiB)'],
      ['loss', 'Packet loss (%)'], ['latency', 'Heartbeat latency (ms)'],
    ]} /></Section>
  </div>;
}

export function RequestsPage() {
  const [params] = useSearchParams();
  const [records, setRecords] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    const update = async () => {
      try {
        const { requests } = await api('/requests', { signal: controller.signal });
        setRecords(requests);
        setError('');
      } catch (reason) {
        if (!controller.signal.aborted) setError(reason.message);
      }
    };
    update();
    const timer = setInterval(update, 2500);
    return () => { controller.abort(); clearInterval(timer); };
  }, []);
  return <Section title="My request history" description="Simulator receipts update as each stage becomes available.">
    {error && <Notice tone="error">{error}</Notice>}
    {records?.length ? <Accordion type="multiple" defaultValue={[params.get('command')].filter(Boolean)}>
      {records.map((item) => <AccordionItem key={item.id} value={item.id}>
        <AccordionTrigger><span><strong>{item.label}</strong><small>{item.target} · {fullTime(item.issuedAt)}</small></span><Badge>{pretty(item.status)}</Badge></AccordionTrigger>
        <AccordionContent>
          <Facts entries={[[ 'Request ID', <span className="mono wrap">{item.id}</span> ], ['Reason', item.reason], ['Expires', fullTime(item.expiresAt)]]} />
          <ol className="receipt-log">{item.history.map((step) => <li key={step.status}><Badge>{pretty(step.status)}</Badge><span>{step.detail}</span><time>{fullTime(step.time)}</time></li>)}</ol>
        </AccordionContent>
      </AccordionItem>)}
    </Accordion> : <p className="panel-body muted">{records ? 'You have not submitted a demo request.' : 'Loading requests…'}</p>}
  </Section>;
}

const roles = ['VIEWER', 'OPERATOR', 'AUDITOR', 'ADMINISTRATOR'];

export function SettingsPage({ user, data, compact, setCompact }) {
  const isAdmin = user.role === 'ADMINISTRATOR';
  const [users, setUsers] = useState([]);
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!isAdmin) return;
    const controller = new AbortController();
    api('/users', { signal: controller.signal }).then(({ users: found }) => setUsers(found)).catch((error) => {
      if (!controller.signal.aborted) setMessage({ tone: 'error', text: error.message });
    });
    return () => controller.abort();
  }, [isAdmin]);
  async function create(event) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setMessage(null);
    try {
      const { user: created } = await api('/users', { method: 'POST', body: Object.fromEntries(new FormData(form)) });
      setUsers((list) => [...list, { ...created, _id: created.id }].sort((a, b) => a.username.localeCompare(b.username)));
      form.reset();
      setMessage({ tone: 'info', text: `Created ${created.username}.` });
    } catch (error) {
      setMessage({ tone: 'error', text: error.message });
    } finally {
      setBusy(false);
    }
  }
  return <div className="page-stack">
    <Section title="Console configuration">
      <Accordion type="multiple" defaultValue={['connection', 'display']}>
        <AccordionItem value="connection"><AccordionTrigger>Telemetry and broker</AccordionTrigger>
          <AccordionContent><Facts entries={[
            ['Data mode', <Badge tone="amber">DEMO</Badge>], ['MQTT adapter', <Badge>{data.live.connection}</Badge>],
            ['Backend', 'Connected'], ['Request storage', 'MongoDB'], ['Ledger coverage', 'Latest 500 requests'],
          ]} /></AccordionContent>
        </AccordionItem>
        <AccordionItem value="display"><AccordionTrigger>Display preferences</AccordionTrigger>
          <AccordionContent><label className="check-label"><input type="checkbox" checked={compact} onChange={(event) => setCompact(event.target.checked)} /> Use compact table rows</label></AccordionContent>
        </AccordionItem>
      </Accordion>
    </Section>
    {isAdmin && <Section title="Accounts" description="Create a named account with the minimum role it requires.">
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
      <form className="form-grid panel-body" onSubmit={create}>
        <label>Username<input name="username" required minLength={3} maxLength={40} autoComplete="off" placeholder="operator.name" /></label>
        <label>Role<select name="role">{roles.map((role) => <option value={role} key={role}>{pretty(role)}</option>)}</select></label>
        <label>Initial password<input type="password" name="password" required minLength={14} maxLength={128} autoComplete="new-password" /></label>
        <div className="form-actions"><button className="button primary" disabled={busy}><Plus size={15} />{busy ? 'Creating…' : 'Create account'}</button></div>
      </form>
      <DataTable rows={users.map(({ _id, ...item }) => ({ ...item, id: _id }))} columns={[
        ['username', 'Username'], ['role', 'Role', (item) => pretty(item.role)],
      ]} empty="No accounts loaded." />
    </Section>}
  </div>;
}
