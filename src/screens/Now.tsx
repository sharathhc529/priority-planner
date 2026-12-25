import { useState } from 'react';
import { keepChoice, lastChoice, type Calendar } from '../calendar';
import { Sortable } from '../Sortable';
import { TimeField } from '../TimeField';
import type { ScreenProps } from '../App';
import { about, blockLeft, clock, dueText, dur, heading, minutesLeft, MAX_PRIORITY, newEvent, suggest } from '../logic';
import { Icon } from '../Icon';
import { Running } from './Doing';
import { Spark } from '../Spark';
import { Progress } from '../Progress';
import { Check } from './Priority';

export function NowScreen({ v, now, a, go, cal, al, openBell }: ScreenProps) {
  const [skip, setSkip] = useState(0);
  // Paused tasks already have Resume under Doing, so Next up offers something else.
  const s = suggest(v.priority.filter((t) => !v.paused.includes(t)), v.events, now, skip);
  const until = s.next && s.gap !== null ? `${dur(Math.max(1, s.gap))} until ${s.next.title}. ` : 'Nothing fixed ahead today. ';
  return <>
    <header>
      <div><h1>Now</h1><p>{heading(now)}</p></div>
      <button className={`bell ${al.on ? 'on' : ''}`} aria-label={`Reminders: ${al.on ? 'on' : 'off'}`} onClick={openBell}><Icon name="bell" /></button>
      <button className="add" aria-label="Add a task" onClick={() => a.setForm({})}><Icon name="plus" /><span>Add a task</span></button>
    </header>

    <div className="split">
      <div className="stack">
        {(v.running || v.paused.length > 0) && <section>
          <h3>Doing <small>{v.running ? '1 running' : 'Paused'}</small></h3>
          <div className="list">
            {v.running && <Running t={v.running} now={now} a={a} />}
            {v.paused.map((t) => <div className="card line" key={t.id}><Icon name="pause" /><span className="grow">{t.title}<Progress t={t} now={now} /></span><small>{t.run ? `${Math.ceil(blockLeft(t, now) / 60_000)}m left` : `${t.blocks.length} block${t.blocks.length > 1 ? 's' : ''}`}</small>
              <button className={`btn small ${v.running ? '' : 'green'}`} aria-label={`Resume ${t.title}`} onClick={() => a.start(t)}>Resume</button></div>)}
          </div>
        </section>}
        {s.task ? (
          <section className="card hero">
            <Spark t={s.task} />
            <div className="tag"><i />{!s.fits ? 'Start with one block' : s.next ? 'Next up, fits in your gap' : 'Next up'}</div>
            <h2>{s.task.title}</h2>
            <p>{until}This one needs about {dur(minutesLeft(s.task))}.</p>
            <div className="row">
              <button className={`btn grow ${v.running ? '' : 'green'}`} onClick={() => a.start(s.task!)}>{v.running ? 'Switch to this' : 'Start 15 min'}</button>
              {s.count > 1 && <button className="btn square" aria-label="Pick a different task" onClick={() => setSkip(skip + 1)}><Icon name="swap" /></button>}
            </div>
          </section>
        ) : !v.priority.length && (
          <section className="card hero">
            <h2>Nothing in Priority</h2>
            <p>{v.stored.length ? 'Pull one up from Stored, or add something new.' : 'Add the first small thing you want to get done.'}</p>
            <div className="row"><button className="btn green grow" onClick={() => (v.stored.length ? go('stored') : a.setForm({ dest: 'priority' }))}>{v.stored.length ? 'Open Stored' : 'Add a task'}</button></div>
          </section>
        )}
      </div>
      <section>
        <h3>Ahead of you</h3>
        <div className="list">
          {v.ahead.map((e) => (
            <div className="card line" key={e.id}>
              <time className={e.due ? 'warn' : ''}>{clock(e.at)}</time>
              <span className="grow">{e.title}{e.due && ', due'}</span>
              <small className={e.due ? 'warn' : ''}>{e.at > now ? dur(Math.max(1, Math.round((e.at - now) / 60_000))) : 'late'}</small>
              {!e.due && <button className="mini" aria-label={`Remove ${e.title}`} onClick={() => a.remove(v.events.find((x) => x.id === e.id)!)}><Icon name="close" /></button>}
            </div>
          ))}
          <AddEvent now={now} cal={cal} save={(t, at, on) => a.put({ ...newEvent(t, at), cal: on })} />
        </div>
      </section>
    </div>

    <div className="cols">
      <section>
        <h3>Priority <small>{v.priority.length} of {MAX_PRIORITY}</small></h3>
        <Sortable items={v.priority} onMove={a.move} render={(t, handle) => (
            <div className="card line">
              {handle}<Check t={t} a={a} strong={t.id === s.task?.id} />
              <button className="title grow" onClick={() => a.setForm({ task: t })}>{t.title}
                <small className={`wide ${t.due ? 'warn' : ''}`}>{t.due ? dueText(t.due, now) : about(t)}</small><Progress t={t} now={now} /></button>
              <small className="phone">{dur(minutesLeft(t))}</small>
            </div>
          )} />
        {!v.priority.length && <p className="empty">No tasks picked for now.</p>}
      </section>
      <section className="wide">
        <h3>Stored <small>{v.stored.length} parked</small></h3>
        <div className="list">
          {v.stored.slice(0, 3).map((t) => <button className="card line title" key={t.id} onClick={() => a.setForm({ task: t })}>{t.title}</button>)}
          {v.stored.length > 0 ? <button className="dashed" onClick={() => go('stored')}>See all {v.stored.length}</button> : <p className="empty">Nothing parked.</p>}
        </div>
      </section>
    </div>
  </>;
}

function AddEvent({ now, cal, save }: { now: number; cal: Calendar; save: (title: string, at: number, onCalendar: boolean) => void }) {
  const [on, setOn] = useState(lastChoice);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [time, setTime] = useState('');
  if (!open) return <button className="link left" onClick={() => setOpen(true)}>Add a meeting or fixed time</button>;
  const [h, m] = time.split(':').map(Number);
  const at = time ? new Date(now).setHours(h, m, 0, 0) : 0;
  return (
    <form className="event" onSubmit={(e) => { e.preventDefault(); if (title.trim() && at > now) { const put = cal.available && on; save(title.trim(), at, put); if (cal.available) keepChoice(on); if (put && !cal.ready()) cal.connect(); setTitle(''); setTime(''); setOpen(false); } }}>
      <input aria-label="What is it" placeholder="Team standup" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
      <TimeField label="Time today" value={time} onChange={setTime} />
      {cal.available && <label className="tick"><input type="checkbox" checked={on} onChange={(e) => setOn(e.target.checked)} />Add to Google Calendar</label>}
      <button className="btn dark" disabled={!title.trim() || at <= now}>Add</button>
      {time && at <= now && <small className="warn">That time has passed today.</small>}
    </form>
  );
}
