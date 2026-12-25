import { useState } from 'react';
import type { ScreenProps } from '../App';
import { about, clock, dueText, dur, heading, minutesLeft, MAX_PRIORITY, newEvent, suggest } from '../logic';
import { Icon } from '../Icon';
import { Running } from './Doing';
import { Check } from './Priority';

export function NowScreen({ v, now, a, go }: ScreenProps) {
  const [skip, setSkip] = useState(0);
  const s = suggest(v.priority, v.events, now, skip);
  const until = s.next && s.gap !== null ? `${dur(Math.max(1, s.gap))} until ${s.next.title}. ` : 'Nothing fixed ahead today. ';
  return <>
    <header>
      <div><h1>Now</h1><p>{heading(now)}</p></div>
      <button className="add" aria-label="Add a task" onClick={() => a.setForm({})}><Icon name="plus" /><span>Add a task</span></button>
    </header>

    <div className="split">
      {s.task ? (
        <section className="card hero">
          <div className="tag"><i />{!s.fits ? 'Start with one block' : s.next ? 'Fits in your gap' : 'Next up'}</div>
          <h2>{s.task.title}</h2>
          <p>{until}This one needs about {dur(minutesLeft(s.task))}.</p>
          <div className="row">
            <button className="btn green grow" onClick={() => a.start(s.task!)}>Start 15 min</button>
            {s.count > 1 && <button className="btn square" aria-label="Pick a different task" onClick={() => setSkip(skip + 1)}><Icon name="swap" /></button>}
          </div>
        </section>
      ) : (
        <section className="card hero">
          <h2>{v.running ? 'One thing is running' : 'Nothing in Priority'}</h2>
          <p>{v.running ? v.running.title : v.stored.length ? 'Pull one up from Stored, or add something new.' : 'Add the first small thing you want to get done.'}</p>
          <div className="row">
            {v.running ? <button className="btn green grow" onClick={() => go('doing')}>See the timer</button>
              : <button className="btn green grow" onClick={() => (v.stored.length ? go('stored') : a.setForm({ dest: 'priority' }))}>{v.stored.length ? 'Open Stored' : 'Add a task'}</button>}
          </div>
        </section>
      )}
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
          <AddEvent now={now} save={(t, at) => a.put(newEvent(t, at))} />
        </div>
      </section>
    </div>

    <div className="cols">
      <section>
        <h3>Priority <small>{v.priority.length} of {MAX_PRIORITY}</small></h3>
        <div className="list">
          {v.priority.map((t) => (
            <div className="card line" key={t.id}>
              <Check t={t} a={a} strong={t.id === s.task?.id} />
              <button className="title grow" onClick={() => a.setForm({ task: t })}>{t.title}
                <small className={`wide ${t.due ? 'warn' : ''}`}>{t.due ? dueText(t.due, now) : about(t)}</small></button>
              <small className="phone">{dur(minutesLeft(t))}</small>
            </div>
          ))}
          {!v.priority.length && <p className="empty">No tasks picked for now.</p>}
        </div>
      </section>
      <section className="wide">
        <h3>Doing <small>{v.running ? '1 running' : 'None running'}</small></h3>
        <div className="list">
          {v.running && <Running t={v.running} now={now} a={a} />}
          {v.paused.map((t) => <div className="card line" key={t.id}><Icon name="pause" /><span className="grow">{t.title}</span><small>{t.blocks.length} block{t.blocks.length > 1 && 's'}</small></div>)}
          {!v.running && !v.paused.length && <p className="empty">Start a block and it shows here.</p>}
        </div>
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

function AddEvent({ now, save }: { now: number; save: (title: string, at: number) => void }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [time, setTime] = useState('');
  if (!open) return <button className="link left" onClick={() => setOpen(true)}>Add a meeting or fixed time</button>;
  const [h, m] = time.split(':').map(Number);
  const at = time ? new Date(now).setHours(h, m, 0, 0) : 0;
  return (
    <form className="event" onSubmit={(e) => { e.preventDefault(); if (title.trim() && at > now) { save(title.trim(), at); setTitle(''); setTime(''); setOpen(false); } }}>
      <input aria-label="What is it" placeholder="Team standup" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
      <input aria-label="Time today" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
      <button className="btn dark" disabled={!title.trim() || at <= now}>Add</button>
      {time && at <= now && <small className="warn">That time has passed today.</small>}
    </form>
  );
}
