import { plain, Rich } from '../Rich';
import { useState } from 'react';
import type { ScreenProps } from '../App';
import type { Repeat } from '../types';
import { clock, isRepeat, startOfDay } from '../logic';
import { GoneRow } from '../GoneLog';
import { between, daysTo, inDays, longDate, needsYou, PRESETS, says, timing } from '../repeat';
import { Header } from '../Header';
import { Icon } from '../Icon';

const MON = Array.from({ length: 12 }, (_, i) => new Date(2027, i, 1).toLocaleDateString('en-GB', { month: 'short' }));
const point = (deg: number, r: number) => [150 + Math.sin(deg * Math.PI / 180) * r, 150 - Math.cos(deg * Math.PI / 180) * r].map((n) => n.toFixed(2));

/** The next twelve months as a ring. Darker months hold more, and a tap shows what is in them. */
function Wheel({ list, now, on, pick }: { list: Repeat[]; now: number; on: number | null; pick: (m: number | null) => void }) {
  const d = new Date(now), start = startOfDay(now), end = new Date(d.getFullYear() + 1, d.getMonth(), 1).getTime();
  const count = Array<number>(12).fill(0);
  list.forEach((r) => between(r, end).forEach((t) => { count[t < start ? d.getMonth() : new Date(t).getMonth()]++; }));
  const top = Math.max(1, ...count), shade = (n: number) => (n ? ['#D3E2D8', '#9FC0AB', '#5F9272', '#2C4D38'][Math.min(3, Math.ceil((n / top) * 4) - 1)] : '#EDEBE4');
  const hand = (d.getMonth() + (d.getDate() - 1) / 31) * 30, next = list[0];
  const [tx, ty] = point(hand, 146), [ux, uy] = point(hand, 92);
  return (
    <div className="wheel">
      <svg viewBox="0 0 300 300" role="group" aria-label="The next 12 months">
        {MON.map((name, m) => {
          const a = m * 30 + 1.2, b = m * 30 + 28.8, [x1, y1] = point(a, 142), [x2, y2] = point(b, 142), [x3, y3] = point(b, 96), [x4, y4] = point(a, 96), [lx, ly] = point(m * 30 + 15, 119), dark = shade(count[m]) === '#2C4D38' || shade(count[m]) === '#5F9272';
          const go = () => pick(on === m ? null : m);
          return (
            <g key={name} role="button" tabIndex={0} aria-pressed={on === m} aria-label={`${name}: ${count[m]} due`} className={`${on === m ? 'on' : ''} ${dark ? 'dark' : ''}`} onClick={go} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }}>
              <path d={`M${x1} ${y1}A142 142 0 0 1 ${x2} ${y2}L${x3} ${y3}A96 96 0 0 0 ${x4} ${y4}Z`} fill={shade(count[m])} />
              <text x={lx} y={Number(ly) - (count[m] ? 6 : 0)}>{name}</text>{count[m] > 0 && <text x={lx} y={Number(ly) + 10} className="n">{count[m]}</text>}
            </g>
          );
        })}
        <line x1={ux} y1={uy} x2={tx} y2={ty} className="today" />
      </svg>
      <div className="hub">{next ? <><small>Next</small><b><Rich text={next.title} /></b><span className={daysTo(next.next, now) <= 0 ? 'warn' : ''}>{inDays(next.next, now)}</span></> : <><b>All clear</b><small>Add your first one</small></>}</div>
    </div>
  );
}

export const LogDue = ({ at, due }: { at: number; due: number }) => <small>Was due {longDate(due)}. <span className={daysTo(at, due) > 0 ? 'warn' : ''}>{timing(at, due)}</span></small>;

export function RemindersScreen({ v, now, a, openBell, al }: ScreenProps) {
  const [month, setMonth] = useState<number | null>(null);
  const [whole, setWhole] = useState(false);
  const list = v.repeats, d = new Date(now), end = new Date(d.getFullYear() + 1, d.getMonth(), 1).getTime();
  const row = (r: Repeat, at = r.next) => {
    const n = daysTo(at, now), hot = at === r.next && needsYou(r, now), day = new Date(at);
    return (
      <div className={`card line remind ${hot ? 'hot' : ''}`} key={`${r.id}${at}`}>
        <div className="leaf" aria-hidden="true"><small>{MON[day.getMonth()]}</small><b>{day.getDate()}</b></div>
        <button className="title grow" onClick={() => a.setRemind({ item: r })}><Rich text={r.title} />{r.amount && <em>{r.amount}</em>}
          <small className={n <= 0 ? 'warn' : ''}>{inDays(at, now)}{day.getFullYear() !== d.getFullYear() && n > 60 ? `, ${day.getFullYear()}` : ''}</small>
          <small>{says(r)}{r.before > 0 && `, reminds ${r.before} day${r.before > 1 ? 's' : ''} before`}</small>{at === r.next && r.log.length > 0 && <small>Last done {longDate(r.log[r.log.length - 1].at)}</small>}</button>
        {at === r.next && <button className={`btn small ${hot ? 'green' : ''}`} aria-label={`Done: ${plain(r.title)}`} onClick={() => a.finishRepeat(r)}>Done</button>}
      </div>
    );
  };
  const soon = list.filter((r) => !needsYou(r, now) && daysTo(r.next, now) <= 30), rest = list.filter((r) => !needsYou(r, now) && daysTo(r.next, now) > 30), hot = list.filter((r) => needsYou(r, now));
  const inMonth = month === null ? [] : list.flatMap((r) => between(r, end).filter((t) => (t < startOfDay(now) ? d.getMonth() : new Date(t).getMonth()) === month).map((t) => ({ r, t }))).sort((x, y) => x.t - y.t);
  // Done and deleted together, latest first.
  const log: { at: number; r: Repeat; due?: number; amount?: string | null }[] = [...v.repeatLog, ...v.gone.filter(isRepeat).map((r) => ({ at: r.deletedAt!, r }))].sort((x, y) => y.at - x.at);
  const left = PRESETS.filter((p) => !list.some((r) => plain(r.title).toLowerCase() === p.title.toLowerCase()));
  return <>
    <Header icon="remind" title="Reminders" sub="Renewals, premiums and bills." settings={openBell} add={() => a.setRemind({})} what="Add a reminder" />
    <div className="remindgrid">
      <Wheel list={list} now={now} on={month} pick={setMonth} />
      <div className="stack">
        {list.length > 0 && !al.on && <div className="note demo"><span>Notifications are off on this device.</span><button className="link" onClick={() => void al.toggle()}>Turn on</button></div>}
        {month !== null ? <section>
          <h3>{new Date(2027, month, 1).toLocaleDateString('en-GB', { month: 'long' })} <button className="link" onClick={() => setMonth(null)}>Show all</button></h3>
          <div className="list">{inMonth.map(({ r, t }) => row(r, t))}{!inMonth.length && <p className="empty">Nothing due in this month.</p>}</div>
        </section> : <>
          {hot.length > 0 && <section><h3>Needs you now <small>{hot.length}</small></h3><div className="list">{hot.map((r) => row(r))}</div></section>}
          {soon.length > 0 && <section><h3>Next 30 days <small>{soon.length}</small></h3><div className="list">{soon.map((r) => row(r))}</div></section>}
          {rest.length > 0 && <section><h3>Later <small>{rest.length}</small></h3><div className="list">{rest.map((r) => row(r))}</div></section>}
        </>}
        {left.length > 0 && month === null && <section>
          <h3>Quick start</h3>
          <div className="chips">{left.map((p) => <button key={p.title} onClick={() => a.setRemind({ preset: p })}><Icon name="plus" /><Rich text={p.title} /></button>)}</div>
        </section>}
        {log.length > 0 && month === null && <section>
          <h3>Log <small>{log.length}</small></h3>
          <div className="card log">{(whole ? log : log.slice(0, 5)).map((l) => {
            if (l.due === undefined) return <GoneRow key={l.r.id} i={l.r} a={a} />;
            const text = <><Icon name="done" /><span><b><Rich text={l.r.title} />{l.amount && <em>{l.amount}</em>}</b><small>Done {longDate(l.at)}, {clock(l.at)}</small><LogDue at={l.at} due={l.due} /></span></>, key = `${l.r.id}${l.at}`;
            return l.r.deletedAt ? <div key={key}>{text}</div> : <button key={key} onClick={() => a.setRemind({ item: l.r })}>{text}</button>;
          })}</div>
          {!whole && log.length > 5 && <button className="dashed" onClick={() => setWhole(true)}>Show all {log.length}</button>}
        </section>}
      </div>
    </div>
  </>;
}
