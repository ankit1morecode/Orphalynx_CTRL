import { ArrowUpRight, Check, CircleAlert, Clock3, Hexagon, Info, Radio, TriangleAlert } from 'lucide-react';
import { Link } from 'react-router';

export const pretty = (value) => value ? value.replaceAll('_', ' ').toLowerCase().replace(/^./, (letter) => letter.toUpperCase()) : 'Unavailable';
export const utcTime = (time) => time ? new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC', hour: '2-digit', minute: '2-digit', second: '2-digit',
}).format(new Date(time)) : 'Unavailable';
export const fullTime = (time) => time ? `${time.slice(0, 10)} ${utcTime(time)} UTC` : 'Unavailable';
export const measure = (value, unit) => value == null ? 'Unavailable' : `${value.toLocaleString('en')}${unit}`;

const tones = {
  online: 'green', healthy: 'green', completed: 'green', accepted: 'blue', normal: 'green', trusted: 'green', verified: 'green', resolved: 'green',
  degraded: 'amber', stale: 'amber', requested: 'amber', pending: 'amber', investigating: 'amber', validating: 'amber', medium: 'amber',
  critical: 'red', high: 'red', rejected: 'red', failed: 'red',
  corroborated: 'blue', low: 'blue', received: 'blue', original: 'blue', relayed: 'purple',
};

export function Brand() {
  return <div className="brand">
    <span className="brand-mark" aria-hidden="true"><Hexagon size={27} /><Radio size={15} /></span>
    <span className="brand-name">Orphalynx<span>.CTRL</span><small>OPERATIONS CONSOLE</small></span>
  </div>;
}

export function Badge({ children, tone, dot = true }) {
  const color = tone ?? tones[String(children).toLowerCase()] ?? 'neutral';
  return <span className={`badge ${color}`}>{dot && <i aria-hidden="true" />}{children}</span>;
}

export function Section({ title, description, action, className = '', children }) {
  return <section className={`panel ${className}`}>
    <div className="panel-heading">
      <div><h2>{title}</h2>{description && <p>{description}</p>}</div>{action}
    </div>
    {children}
  </section>;
}

export function TextLink({ to, children }) {
  return <Link className="text-link" to={to}>{children}<ArrowUpRight size={14} aria-hidden="true" /></Link>;
}

export function Notice({ children, tone = 'info' }) {
  const Icon = tone === 'error' ? CircleAlert : tone === 'warning' ? TriangleAlert : Info;
  return <div className={`notice ${tone}`} role={tone === 'error' ? 'alert' : 'status'}><Icon size={17} aria-hidden="true" /><div>{children}</div></div>;
}

export function DataTable({ columns, rows, empty = 'No matching records.' }) {
  return <div className="table-scroll"><table>
    <thead><tr>{columns.map(([key, label]) => <th scope="col" key={key}>{label}</th>)}</tr></thead>
    <tbody>
      {!rows.length && <tr><td colSpan={columns.length} className="empty-cell">{empty}</td></tr>}
      {rows.map((row) => <tr key={row.id}>{columns.map(([key, _label, display]) => (
        <td key={key}>{display ? display(row) : row[key] ?? 'Unavailable'}</td>
      ))}</tr>)}
    </tbody>
  </table></div>;
}

export function Facts({ entries }) {
  return <dl className="facts">
    {entries.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value ?? 'Unavailable'}</dd></div>)}
  </dl>;
}

export function Steps({ labels, active }) {
  return <ol className="steps">
    {labels.map((label, index) => <li key={label} className={index < active ? 'done' : index === active ? 'current' : ''} aria-current={index === active ? 'step' : undefined}>
      <span className="step-mark">{index < active ? <Check size={14} aria-hidden="true" /> : index + 1}</span>
      <span>{label}<small>{index < active ? 'Recorded' : index === active ? 'Current stage' : 'Pending'}</small></span>
    </li>)}
  </ol>;
}

export function Updated({ data }) {
  return <span className="updated"><Clock3 size={14} aria-hidden="true" /> Updated {utcTime(data.updatedAt)} UTC</span>;
}
