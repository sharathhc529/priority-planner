import { Rich } from '../Rich';
import { useState } from 'react';
import type { ScreenProps } from '../App';
import type { FixedEvent, Repeat, Task } from '../types';
import { clock, startOfDay } from '../logic';
import { between } from '../repeat';
import { free, slotsOf, slotsOn } from '../slots';
import { Header } from '../Header';
import type { GoogleCals } from '../busy';
import { Ahead } from './Ahead';
import { Icon } from '../Icon';

type Row = { key: string; at: number; time: string; title: string; kind: 'event' | 'task' | 'remind'; sub: string; open: () => void };
const NAMES = { event: 'Event', task: 'Task due', remind: 'Reminder' } as const;

/** A month at a glance, with everything on the chosen day below it. */
export function CalendarScreen({ google, ...p }: ScreenProps & { google: GoogleCals }) {
  const { v, now, a, openBell } = p;
  const [look, setLook] = useState<'ahead' | 'month'>(() => { try { return localStorage.getItem('now.calendarLook') === 'month' ? 'month' : 'ahead'; } catch { return 'ahead'; } });
  const turn = (l: typeof look) => { setLook(l); try { localStorage.setItem('now.calendarLook', l); } catch { /* starts on the 30 days */ } };
  const [day, setDay] = useState(startOfDay(now));
  const [shift, setShift] = useState(0);
  const base = new Date(now), first = new Date(base.getFullYear(), base.getMonth() + shift, 1), end = new Date(first.getFullYear(), first.getMonth() + 1, 1);
  const lead = (first.getDay() + 6) % 7, cells = Math.ceil((lead + (end.getTime() - first.getTime()) / 86_400_000 - 0.1) / 7) * 7;
  const dates = Array.from({ length: cells }, (_, i) => new Date(first.getFullYear(), first.getMonth(), 1 - lead + i).getTime());
  const last = new Date(first.getFullYear(), first.getMonth(), 1 - lead + cells).getTime(), byDay = new Map<number, Row[]>();
  const add = (r: Row) => { const d = startOfDay(r.at); if (d >= dates[0] && d < last) byDay.set(d, [...(byDay.get(d) ?? []), r]); };
  v.allEvents.forEach((e: FixedEvent) => add({ key: e.id, at: e.at, time: e.allDay ? 'All day' : clock(e.at), title: e.title, kind: 'event', sub: [e.from ? 'Appointment' : '', e.end && !e.allDay ? `until ${clock(e.end)}` : '', e.place ?? ''].filter(Boolean).join(', '), open: () => a.setPlan({ was: e }) }));
  [...v.priority, ...v.stored].forEach((t: Task) => t.due && add({ key: t.id, at: t.due, time: clock(t.due), title: t.title, kind: 'task', sub: '', open: () => a.setForm({ task: t }) }));
  v.repeats.forEach((r: Repeat) => between(r, last).forEach((t) => add({ key: `${r.id}${t}`, at: t, time: clock(t), title: r.title, kind: 'remind', sub: r.amount ?? '', open: () => a.setRemind({ item: r }) })));
  byDay.forEach((l) => l.sort((x, y) => x.at - y.at));
  const rows = byDay.get(day) ?? [], today = startOfDay(now);
  const go = (n: number) => { const d = new Date(base.getFullYear(), base.getMonth() + shift + n, 1).getTime(); setShift(shift + n); setDay(shift + n === 0 ? today : d); };
  const label = new Date(day).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  return <>
    <Header icon="calendar" title="Calendar" sub="Everything with a date." settings={openBell} add={() => a.setPlan(look === 'month' ? { day } : {})} what="Add an event" />
    <div className="seg" role="group" aria-label="View"><button aria-pressed={look === 'ahead'} onClick={() => turn('ahead')}>Next 30 days</button><button aria-pressed={look === 'month'} onClick={() => turn('month')}>Month</button></div>
    {look === 'ahead' ? <Ahead {...p} google={google} openSettings={openBell} /> : <div className="calgrid">
      <section className="card month">
        <div className="monthbar"><button className="mini" aria-label="Previous month" onClick={() => go(-1)}><Icon name="back" /></button><b aria-live="polite">{first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</b><button className="mini" aria-label="Next month" onClick={() => go(1)}><Icon name="next" /></button>{(shift !== 0 || day !== today) && <button className="link" onClick={() => { setShift(0); setDay(today); }}>Today</button>}</div>
        <div className="dates">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <small key={i} aria-hidden="true">{d}</small>)}
          {dates.map((d) => { const list = byDay.get(d) ?? [], date = new Date(d); return (
            <button key={d} aria-pressed={d === day} aria-current={d === today ? 'date' : undefined} className={date.getMonth() !== first.getMonth() ? 'out' : ''} aria-label={`${date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}, ${list.length || 'nothing'}${list.length ? ' planned' : ''}`} onClick={() => setDay(d)}>
              <span>{date.getDate()}</span><i>{[...new Set(list.map((r) => r.kind))].map((k) => <u key={k} className={k} />)}</i></button>); })}
        </div>
        <div className="calkey">{(['event', 'task', 'remind'] as const).map((k) => <span key={k}><u className={k} />{NAMES[k]}</span>)}</div>
      </section>
      <div className="stack">
        <section>
          <h3>{day === today ? `Today, ${label}` : label}</h3>
          <div className="list">
            {rows.map((r) => <div className="card line" key={r.key}><button className="title grow when" onClick={r.open}><time>{r.time}</time><span><Rich text={r.title} /><small><u className={r.kind} /> {NAMES[r.kind]}{r.sub && `, ${r.sub}`}</small></span></button></div>)}
            {!rows.length && <p className="empty">Nothing on this day.</p>}
            {day >= today && <button className="dashed" onClick={() => a.setPlan({ day })}><Icon name="plus" />Add an event on this day</button>}
          </div>
        </section>
        {slotsOn() && <section>
          <h3>Appointment times {v.slots.length > 0 && <small>{v.slots.length}</small>}</h3>
          <div className="list">
            {v.slots.map((s) => { const list = slotsOf(s, v.allEvents), open = free(list, now), next = open[0]; return (
              <div className="card line" key={s.id}><button className="title grow" onClick={() => a.setBook({ see: s.id })}><Rich text={s.title} /><small>{open.length} free, {list.filter((x) => x.taken).length} booked</small>{next && <small>Next free {new Date(next.at).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}, {clock(next.at)}</small>}</button><Icon name="next" /></div>); })}
            <button className="dashed" onClick={() => a.setBook({})}><Icon name="plus" />Offer times people can book</button>
          </div>
        </section>}
      </div>
    </div>}
  </>;
}
