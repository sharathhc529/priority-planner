import { useState } from 'react';
import { keepChoice, lastChoice, type Calendar } from '../calendar';
import { Sortable } from '../Sortable';
import { nice, TimeField } from '../TimeField';
import type { ScreenProps } from '../App';
import type { FixedEvent } from '../types';
import { about, clock, dayText, dueText, dur, heading, minutesLeft, MAX_PRIORITY, newEvent, startOfDay, suggest, toField } from '../logic';
import { Header } from '../Header';
import { Icon } from '../Icon';
import { TaskRow } from '../TaskRow';
import { Paused, Running } from './Doing';

export function NowScreen({ v, now, a, go, cal, openBell }: ScreenProps) {
  const [skip, setSkip] = useState(0);
  const [plan, setPlan] = useState<FixedEvent | 'new' | null>(null);
  // Paused tasks already have Resume under Doing, so Next up offers something else.
  const s = suggest(v.priority.filter((t) => !v.paused.includes(t)), v.events, now, skip);
  const until = s.next && s.gap !== null ? `${dur(Math.max(1, s.gap))} until ${s.next.title}. ` : 'Nothing fixed ahead today. ';
  const save = (title: string, at: number, on: boolean) => {
    a.put(plan && plan !== 'new' ? { ...plan, title, at, cal: cal.available ? on : plan.cal } : { ...newEvent(title, at), cal: on });
    setPlan(null);
  };
  return <>
    <Header title="Now" sub={heading(now)} settings={openBell} add={() => a.setForm({ dest: v.priority.length < MAX_PRIORITY ? 'priority' : 'stored' })} />

    <div className="split">
      <div className="stack">
        {(v.running || v.paused.length > 0) && <section>
          <h3>Doing <small>{v.running ? '1 running' : 'Paused'}</small></h3>
          <div className="list">
            {v.running && <Running t={v.running} now={now} a={a} />}
            <Paused v={v} now={now} a={a} />
          </div>
        </section>}
        {s.task ? (
          <section className="card hero">
            <div className="tag"><i />{!s.fits ? 'Start with one block' : s.next ? 'Next up, fits in your gap' : 'Next up'}</div>
            <button className="open" onClick={() => a.setForm({ task: s.task! })}><h2>{s.task.title}</h2></button>
            <p>{until}This one needs about {dur(minutesLeft(s.task))}.</p>
            <div className="row">
              <button className={`btn grow ${v.running ? '' : 'green'}`} onClick={() => a.start(s.task!)}><Icon name="play" />{v.running ? 'Switch to this' : 'Start 15 min'}</button>
              <button className="btn" onClick={() => a.done(s.task!)}><Icon name="done" />Done</button>
              {s.count > 1 && <button className="btn square" aria-label="Pick a different task" title="Pick a different task" onClick={() => setSkip(skip + 1)}><Icon name="swap" /></button>}
            </div>
          </section>
        ) : !v.priority.length && (
          <section className="card hero">
            <h2>Nothing in Priority</h2>
            <p>{v.stored.length ? 'Start one from Stored below, or add something new.' : 'Add the first small thing you want to get done.'}</p>
            <div className="row"><button className="btn green grow" onClick={() => a.setForm({ dest: 'priority' })}><Icon name="plus" />Add a task</button></div>
          </section>
        )}
      </div>
      <section>
        <h3>Ahead of you</h3>
        <div className="list">
          {v.ahead.map((e) => {
            const late = e.at <= now, today = startOfDay(e.at) === startOfDay(now);
            const open = () => { const task = [...v.priority, ...v.stored].find((t) => t.id === e.id); if (task) a.setForm({ task }); else setPlan(v.meetings.find((x) => x.id === e.id) ?? null); };
            return (
              <div className="card line" key={e.id}>
                <button className="title grow when" onClick={open}><time className={e.due ? 'warn' : ''}>{late && !today ? 'Overdue' : clock(e.at)}</time><span>{e.title}{e.due && <small className="warn">{late ? 'Deadline passed' : 'Deadline'}</small>}{!today && !late && <small>{dayText(e.at, now)}</small>}</span></button>
                {today && !late && <small>{dur(Math.max(1, Math.round((e.at - now) / 60_000)))}</small>}
              </div>
            );
          })}
          {plan ? <EventForm key={plan === 'new' ? 'new' : plan.id} was={plan === 'new' ? undefined : plan} now={now} cal={cal} save={save} close={() => setPlan(null)} remove={() => { if (plan !== 'new') a.remove(plan); setPlan(null); }} />
            : <button className="link left" onClick={() => setPlan('new')}>Add a meeting or fixed time</button>}
        </div>
      </section>
    </div>

    <div className="cols">
      <section>
        <h3>Priority <small>{v.priority.length} of {MAX_PRIORITY}</small></h3>
        <Sortable items={v.priority} onMove={a.move} render={(t, handle) => (
          <TaskRow t={t} now={now} a={a} handle={handle} strong={t.id === s.task?.id} bar meta={t.due ? <span className="warn">{dueText(t.due, now)}</span> : about(t)} />
        )} />
        {!v.priority.length && <p className="empty">No tasks picked for now.</p>}
      </section>
      <section>
        <h3>Stored <small>{v.stored.length} waiting</small></h3>
        <div className="list">
          {v.stored.slice(0, 3).map((t) => <TaskRow key={t.id} t={t} now={now} a={a} meta={t.due ? <span className="warn">{dueText(t.due, now)}</span> : undefined} />)}
          {v.stored.length > 3 && <button className="dashed" onClick={() => go('stored')}>See all {v.stored.length}</button>}
          {!v.stored.length && <p className="empty">Nothing waiting.</p>}
        </div>
      </section>
    </div>
  </>;
}

function EventForm({ was, now, cal, save, close, remove }: { was?: FixedEvent; now: number; cal: Calendar; save: (title: string, at: number, onCalendar: boolean) => void; close: () => void; remove: () => void }) {
  const [on, setOn] = useState(was ? Boolean(was.cal) : lastChoice());
  const [title, setTitle] = useState(was?.title ?? '');
  const [day, setDay] = useState(toField(was?.at ?? now).slice(0, 10));
  const [time, setTime] = useState(was ? toField(was.at).slice(11) : '');
  const at = time && day ? new Date(`${day}T${time}`).getTime() : 0;
  const past = at > 0 && at <= now;
  return (
    <form className="event card" onSubmit={(e) => {
      e.preventDefault();
      if (!title.trim() || at <= now) return;
      const put = cal.available && on;
      if (cal.available) keepChoice(on);
      if (put && !cal.ready()) void cal.connect();
      save(title.trim(), at, put);
    }}>
      <input className="span" aria-label="What is it" placeholder="Team standup" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} autoFocus={!was} />
      <input type="date" aria-label="Day" value={day} min={toField(now).slice(0, 10)} onChange={(e) => setDay(e.target.value)} onClick={(e) => { try { e.currentTarget.showPicker(); } catch { /* typing still works */ } }} />
      <TimeField label="Time" value={time} onChange={setTime} />
      {cal.available && <label className="tick span"><input type="checkbox" checked={on} onChange={(e) => setOn(e.target.checked)} />Add to Google Calendar</label>}
      {past && <small className="warn span">{nice(time)} has already passed. Pick a later time, or another day.</small>}
      <button type="button" className="btn" onClick={close}>Cancel</button>
      <button className="btn dark" disabled={!title.trim() || at <= now}>{was ? 'Save' : 'Add'}</button>
      {was && <button type="button" className="btn quiet span" onClick={remove}>Delete this</button>}
    </form>
  );
}
