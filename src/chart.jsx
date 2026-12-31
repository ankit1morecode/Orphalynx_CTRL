import { useId } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { measure, utcTime } from './ui.jsx';

export default function TelemetryChart({ samples, fields = ['cpu', 'heap'], showLatest = false }) {
  const id = useId().replaceAll(/[^a-z0-9]/gi, '');
  const latest = samples.at(-1);
  const style = {
    cpu: ['CPU use', '#52d9c8', '%', [0, 100]],
    heap: ['Free heap', '#a196f8', ' KiB', [0, 200]],
    loss: ['Packet loss', '#f4be72', '%', [0, 5]],
    latency: ['Heartbeat latency', '#69b5ff', ' ms', [0, 45]],
  };
  return <>
    <ul className={`chart-key ${showLatest ? 'chart-key-latest' : ''}`} aria-label={showLatest ? 'Latest synthetic sample' : 'Chart series'}>
      {fields.map((field) => <li key={field}>
        <i style={{ background: style[field][1] }} aria-hidden="true" />
        <span>{style[field][0]}</span>
        {showLatest && <strong>{measure(latest?.[field], style[field][2])}</strong>}
      </li>)}
    </ul>
    <div className="chart-area">
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <AreaChart data={samples} margin={{ top: 10, right: 2, bottom: 0, left: 0 }} accessibilityLayer>
          <defs>{fields.map((field) => <linearGradient key={field} id={`${id}-${field}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={style[field][1]} stopOpacity={0.26} />
            <stop offset="100%" stopColor={style[field][1]} stopOpacity={0} />
          </linearGradient>)}</defs>
          <CartesianGrid vertical={false} stroke="#283140" strokeDasharray="4 6" />
          <XAxis dataKey="time" minTickGap={22} tickLine={false} axisLine={false} tickFormatter={(value) => utcTime(value).slice(0, 5)} tick={{ fill: '#8897ae', fontSize: 11 }} />
          <YAxis yAxisId={fields[0]} width={36} tickLine={false} axisLine={false} tickCount={5} domain={style[fields[0]][3]} tickFormatter={(value) => `${value}${style[fields[0]][2]}`} tick={{ fill: '#8897ae', fontSize: 10 }} />
          {fields.slice(1).map((field) => (
            <YAxis key={field} yAxisId={field} orientation="right" width={56} domain={style[field][3]}
              tickLine={false} axisLine={false} tickCount={5} tickFormatter={(value) => `${value}${style[field][2]}`}
              tick={{ fill: '#8897ae', fontSize: 10 }} />
          ))}
          <Tooltip labelFormatter={utcTime} formatter={(value, _name, item) => [`${value}${style[item.dataKey][2]}`, style[item.dataKey][0]]}
            contentStyle={{ background: '#151d2a', border: '1px solid #334157', borderRadius: 8, color: '#e7ecf6' }}
            labelStyle={{ color: '#e7ecf6' }} />
          {fields.map((field) => <Area key={field} yAxisId={field} type="monotone" dataKey={field} stroke={style[field][1]}
            strokeWidth={2} fill={`url(#${id}-${field})`} isAnimationActive={false} />)}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  </>;
}
