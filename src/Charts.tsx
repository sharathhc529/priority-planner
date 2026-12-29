import type { ReactNode } from 'react';

/** One column a day. The number sits on the column, so nothing has to be read off an axis. */
export function Days({ days, unit }: { days: { at: number; n: number }[]; unit: string }) {
  const top = Math.max(1, ...days.map((d) => d.n)), many = days.length > 10;
  const name = (t: number) => new Date(t).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' });
  return (
    <div className={`days ${many ? 'many' : ''}`} role="img" aria-label={days.filter((d) => d.n).map((d) => `${name(d.at)}: ${d.n}`).join(', ') || `No ${unit} in this time`}>
      {days.map((d, i) => {
        const last = i === days.length - 1;
        return (
          <div key={d.at} className={last ? 'today' : ''} title={`${name(d.at)}: ${d.n} ${unit}`}>
            <span className="col"><b>{d.n > 0 && (!many || d.n === top) ? d.n : ''}</b><i style={{ height: d.n ? `${Math.max(6, (d.n / top) * 76)}%` : '2px' }} className={d.n ? '' : 'nil'} /></span>
            <small>{many ? (last || i % 7 === (days.length - 1) % 7 ? new Date(d.at).getDate() : '') : last ? 'Today' : new Date(d.at).toLocaleDateString('en-GB', { weekday: 'short' })}</small>
          </div>
        );
      })}
    </div>
  );
}

/** A bar for each name, longest first. */
export function Bars({ rows }: { rows: { key: string; name: ReactNode; n: number; open?: () => void }[] }) {
  const top = Math.max(1, ...rows.map((r) => r.n));
  return <div className="bars">{rows.map((r) => {
    const inner = <><span className="name">{r.name}</span><span className="rail"><i style={{ width: `${(r.n / top) * 100}%` }} /></span><b>{r.n}</b></>;
    return r.open ? <button key={r.key} onClick={r.open}>{inner}</button> : <div key={r.key}>{inner}</div>;
  })}</div>;
}
