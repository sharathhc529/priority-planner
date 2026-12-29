import { useState } from 'react';
import type { ScreenProps } from '../App';
import type { Task } from '../types';
import { Header } from '../Header';
import { clock, startOfDay } from '../logic';

const dayName = (t: number, now: number) => {
  const d = Math.round((startOfDay(now) - startOfDay(t)) / 86_400_000);
  if (d < 1) return 'Today';
  if (d === 1) return 'Yesterday';
  return new Date(t).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: startOfDay(now) - t > 300 * 86_400_000 ? 'numeric' : undefined });
};

const when = (t: Task) => clock(t.doneAt ?? t.updatedAt) + (t.blocks.length ? `, ${t.blocks.length} block${t.blocks.length > 1 ? 's' : ''}` : '');

/** Finished tasks stay here until they are deleted, one or many at a time. */
export function DoneScreen({ v, now, a, openBell }: ScreenProps) {
  const [picking, setPicking] = useState(false);
  const [ids, setIds] = useState<Set<string>>(new Set());
  // Counts only tasks still in the list, as another device may have changed it.
  const picked = v.done.filter((t) => ids.has(t.id));
  const all = v.done.length > 0 && picked.length === v.done.length;
  const stop = () => { setPicking(false); setIds(new Set()); };
  const flip = (id: string) => setIds((s) => { const n = new Set(s); if (!n.delete(id)) n.add(id); return n; });
  const days: [string, Task[]][] = [];
  for (const t of v.done) {
    const name = dayName(t.doneAt ?? t.updatedAt, now);
    if (days.at(-1)?.[0] === name) days.at(-1)![1].push(t); else days.push([name, [t]]);
  }

  return <>
    <Header title="Done" sub={v.done.length ? `${v.done.length} finished, kept until you delete them` : 'Finished tasks collect here.'} settings={openBell}>
      {v.done.length > 0 && <button className="btn small" onClick={() => (picking ? stop() : setPicking(true))}>{picking ? 'Cancel' : 'Select'}</button>}
    </Header>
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
          const text = <span className="grow">{t.title}<small>{when(t)}</small></span>;
          return picking
            ? <label className="card line pickable" key={t.id}><input type="checkbox" checked={ids.has(t.id)} onChange={() => flip(t.id)} />{text}</label>
            : <div className="card line" key={t.id}><button className="title grow" onClick={() => a.setForm({ task: t })}>{t.title}<small>{when(t)}</small></button><button className="btn small" aria-label={`Bring back ${t.title}`} onClick={() => a.restore(t)}>Bring back</button></div>;
        })}</div>
      </section>
    ))}
    {!v.done.length && <p className="empty">Tap the circle beside a task when you finish it, and it moves here.</p>}
  </>;
}
