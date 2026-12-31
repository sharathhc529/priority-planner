import { Rich } from '../Rich';
import { useState } from 'react';
import type { ScreenProps } from '../App';
import type { Task } from '../types';
import { Header } from '../Header';
import { clock, dur, lastDays, startOfDay } from '../logic';
import { Bars, Days } from '../Charts';
import { GoneRow } from '../GoneLog';
import { Dot, TagLine } from '../TagPicker';
import { has, tagsOf } from '../tags';

const dayName = (t: number, now: number) => {
  const d = Math.round((startOfDay(now) - startOfDay(t)) / 86_400_000);
  if (d < 1) return 'Today';
  if (d === 1) return 'Yesterday';
  return new Date(t).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: startOfDay(now) - t > 300 * 86_400_000 ? 'numeric' : undefined });
};

const when = (t: Task) => clock(t.doneAt ?? t.updatedAt) + (t.blocks.length ? `, ${t.blocks.length} block${t.blocks.length > 1 ? 's' : ''}` : '');

/** How things stand and what got done. Finished tasks stay here until they are deleted, one or many at a time. */
export function ReportScreen({ v, now, a, openBell, tags, openTag }: ScreenProps) {
  const [span, setSpan] = useState<7 | 30>(7);
  const [whole, setWhole] = useState(false);
  const [allGone, setAllGone] = useState(false);
  const [picking, setPicking] = useState(false);
  const [ids, setIds] = useState<Set<string>>(new Set());
  // Counts only tasks still in the list, as another device may have changed it.
  const picked = v.done.filter((t) => ids.has(t.id));
  const all = v.done.length > 0 && picked.length === v.done.length;
  const stop = () => { setPicking(false); setIds(new Set()); };
  const flip = (id: string) => setIds((s) => { const n = new Set(s); if (!n.delete(id)) n.add(id); return n; });
  // The summary comes first. The list below it starts short, and shows everything when choosing what to delete.
  const chart = lastDays(v.done.map((t) => t.doneAt ?? t.updatedAt), span, now), since = chart[0].at;
  const recent = v.done.filter((t) => (t.doneAt ?? t.updatedAt) >= since), focus = v.blocks.filter((b) => b.at >= since).reduce((n, b) => n + b.min, 0);
  const byTag = [...tags.map((tag) => ({ key: tag, name: <><Dot tag={tag} />{tag}</>, n: recent.filter((t) => has(t, tag)).length, open: () => openTag(tag) })).filter((r) => r.n).sort((x, y) => y.n - x.n),
    { key: '', name: 'No tag', n: recent.filter((t) => !tagsOf(t).length).length }].filter((r) => r.n);
  const live = [...v.priority, ...v.stored];
  const openBy = [...tags.map((tag) => ({ key: tag, name: <><Dot tag={tag} />{tag}</>, n: live.filter((t) => has(t, tag)).length, open: () => openTag(tag) })).filter((r) => r.n).sort((x, y) => y.n - x.n),
    { key: '', name: 'No tag', n: live.filter((t) => !tagsOf(t).length).length, open: () => openTag(null) }].filter((r) => r.n);
  const shown = whole || picking ? v.done : v.done.slice(0, 5);
  // Deleted reminders are in their own log.
  const gone = v.gone.filter((i) => i.type !== 'repeat');
  const days: [string, Task[]][] = [];
  for (const t of shown) {
    const name = dayName(t.doneAt ?? t.updatedAt, now);
    if (days.at(-1)?.[0] === name) days.at(-1)![1].push(t); else days.push([name, [t]]);
  }

  return <>
    <Header icon="report" title="Report" sub={`${live.length} open, ${v.done.length} finished so far.`} settings={openBell}>
      {v.done.length > 0 && <button className="btn small" onClick={() => (picking ? stop() : setPicking(true))}>{picking ? 'Cancel' : 'Select'}</button>}
    </Header>
    {!picking && (v.done.length > 0 || focus > 0) && <>
      <div className="seg" role="group" aria-label="Time to look at">{([7, 30] as const).map((d) => <button key={d} aria-pressed={span === d} onClick={() => setSpan(d)}>Last {d} days</button>)}</div>
      <div className="tiles">
        <div className="card"><b>{recent.length}</b><small>finished</small></div>
        <div className="card"><b>{focus ? dur(focus) : '0m'}</b><small>of timed work</small></div>
        <div className="card"><b>{chart.filter((d) => d.n).length}</b><small>of {span} days active</small></div>
      </div>
      <section className="card panel"><h3>{recent.length ? `${recent.length} done in the last ${span} days` : `Nothing done in the last ${span} days`}</h3><Days days={chart} unit="done" /></section>
      {byTag.length > 0 && <section className="card panel"><h3>Finished by tag</h3><Bars rows={byTag} /></section>}
    </>}
    {!picking && openBy.length > 0 && <section className="card panel"><h3>Open tasks by tag <button className="link" onClick={() => openTag(null)}>Tags</button></h3><Bars rows={openBy} /></section>}
    {picking && v.done.length > 0 && (
      <div className="bulk">
        <label><input type="checkbox" checked={all} ref={(e) => { if (e) e.indeterminate = picked.length > 0 && !all; }} onChange={() => setIds(new Set(all ? [] : v.done.map((t) => t.id)))} />Select all</label>
        <button className="btn danger" disabled={!picked.length} onClick={() => { a.removeMany(picked); stop(); }}>Delete{picked.length > 0 && ` ${picked.length}`}</button>
      </div>
    )}
    {days.map(([name, tasks]) => (
      <section key={name}>
        <h3>{name} <small>{tasks.length}</small></h3>
        <div className="list">{tasks.map((t) => {
          const text = <span className="grow"><Rich text={t.title} /><small>{when(t)}</small></span>;
          return picking
            ? <label className="card line pickable" key={t.id}><input type="checkbox" checked={ids.has(t.id)} onChange={() => flip(t.id)} />{text}</label>
            : <div className="card line" key={t.id}><button className="title grow" onClick={() => a.setForm({ task: t })}><Rich text={t.title} /><small>{when(t)}</small><TagLine t={t} /></button><button className="btn small" aria-label={`Bring back ${t.title}`} onClick={() => a.restore(t)}>Bring back</button></div>;
        })}</div>
      </section>
    ))}
    {shown.length < v.done.length && <button className="dashed" onClick={() => setWhole(true)}>Show all {v.done.length}</button>}
    {!v.done.length && <p className="empty">Tap the circle beside a task when you finish it, and it moves here.</p>}
    {!picking && gone.length > 0 && <section>
      <h3>Deleted <small>{gone.length}</small></h3>
      <div className="card log">{(allGone ? gone : gone.slice(0, 5)).map((i) => <GoneRow key={i.id} i={i} a={a} />)}</div>
      {!allGone && gone.length > 5 && <button className="dashed" onClick={() => setAllGone(true)}>Show all {gone.length}</button>}
    </section>}
  </>;
}
