import { plain, Rich } from '../Rich';
import { useState } from 'react';
import type { ScreenProps } from '../App';
import { blockLeft, clock, dayText, dur, heading, lastDays, minutesLeft, MAX_PRIORITY, pickUp, startOfDay } from '../logic';
import { daysTo } from '../repeat';
import { has, tagsOf } from '../tags';
import { Bars, Days } from '../Charts';
import { Header } from '../Header';
import { Icon } from '../Icon';
import { Dot, TagLine } from '../TagPicker';
import { TaskRow } from '../TaskRow';
import { Running } from './InProgress';

/** The dashboard: what to do now, what to pick up after, and how everything stands. */
export function NowScreen({ v, now, a, go, openBell, tags, openTag }: ScreenProps) {
  const [skip, setSkip] = useState(0);
  const picks = pickUp(v, now);
  const first = v.running || !picks.length ? null : picks[skip % picks.length];
  const rest = picks.filter((p) => p !== first).slice(0, 5);
  const gap = v.events[0] ? Math.max(1, Math.floor((v.events[0].at - now) / 60_000)) : null;
  const open = [...v.priority, ...v.stored], waiting = v.priority.length - v.inProgress;
  const late = open.filter((t) => t.due && t.due <= now).length, today = open.filter((t) => t.due && t.due > now && startOfDay(t.due) === startOfDay(now)).length;
  const parts = [{ name: 'In progress', n: v.inProgress, to: 'priority' }, { name: 'Priority', n: waiting, to: 'priority' }, { name: 'Parked', n: v.stored.length, to: 'stored' }] as const;
  const week = lastDays(v.done.map((t) => t.doneAt ?? t.updatedAt), 7, now), weekDone = week.reduce((n, d) => n + d.n, 0);
  const byTag = [...tags.map((tag) => ({ key: tag, name: <><Dot tag={tag} />{tag}</>, n: open.filter((t) => has(t, tag)).length, open: () => openTag(tag) })).filter((r) => r.n).sort((x, y) => y.n - x.n).slice(0, 6),
    { key: '', name: 'No tag', n: open.filter((t) => !tagsOf(t).length).length, open: () => openTag(null) }].filter((r) => r.n);

  return <>
    <Header icon="now" title="Now" sub={heading(now)} settings={openBell} add={() => a.setForm({ dest: v.priority.length < MAX_PRIORITY ? 'priority' : 'stored' })} />

    {open.length > 0 && <section className="card panel stand">
      <h3><span><b className="big-n">{open.length}</b> open task{open.length > 1 && 's'}</span>{(late > 0 || today > 0) && <span className="warn">{[late && `${late} overdue`, today && `${today} due today`].filter(Boolean).join(', ')}</span>}</h3>
      <div className="strip" aria-hidden="true">{parts.map((p, i) => p.n > 0 && <i key={p.name} className={`s${i}`} style={{ flexGrow: p.n }} />)}</div>
      <div className="keys">{parts.map((p, i) => <button key={p.name} onClick={() => go(p.to)}><i className={`s${i}`} />{p.name} <b>{p.n}</b></button>)}</div>
    </section>}

    <div className="split">
      <div className="stack">
        {v.running ? <Running t={v.running} now={now} a={a} /> : first ? (
          <section className="card hero">
            <div className={`tag ${first.late ? 'warn' : ''}`}><i />Do this next: {first.why.charAt(0).toLowerCase() + first.why.slice(1)}</div>
            <button className="open" onClick={() => a.setForm({ task: first.t })}><h2><Rich text={first.t.title} /></h2></button>
            <TagLine t={first.t} />
            <p>Needs about {dur(minutesLeft(first.t))}.{gap !== null && ` You have ${dur(gap)} until ${plain(v.events[0].title)}.`}</p>
            <div className="row">
              <button className="btn grow green" onClick={() => a.start(first.t)}><Icon name="play" />{first.t.run ? `Resume, ${Math.ceil(blockLeft(first.t, now) / 60_000)}m left` : 'Start 15 min'}</button>
              <button className="btn" onClick={() => a.done(first.t)}><Icon name="done" />Done</button>
              {picks.length > 1 && <button className="btn square" aria-label="Pick a different task" title="Pick a different task" onClick={() => setSkip(skip + 1)}><Icon name="swap" /></button>}
            </div>
          </section>
        ) : (
          <section className="card hero">
            <h2>Nothing waiting</h2><p>Add the first small thing you want to get done.</p>
            <div className="row"><button className="btn green grow" onClick={() => a.setForm({ dest: 'priority' })}><Icon name="plus" />Add a task</button></div>
          </section>
        )}
        {rest.length > 0 && <section>
          <h3>{v.running ? 'Pick up next' : 'After that'} <small>Most pressing first</small></h3>
          <div className="list">{rest.map(({ t, why, late }) => <TaskRow key={t.id} t={t} now={now} a={a} meta={<span className={late ? 'warn' : ''}>{why}</span>} />)}</div>
        </section>}
      </div>

      <div className="stack">
        <section>
          <h3>Ahead of you</h3>
          <div className="list">
            {v.ahead.map((e) => {
              const past = e.at <= now, day = startOfDay(e.at) === startOfDay(now);
              const show = () => { const task = open.find((t) => t.id === e.id); const again = v.repeats.find((r) => r.id === e.id); if (task) a.setForm({ task }); else if (again) a.setRemind({ item: again }); else { const was = v.meetings.find((x) => x.id === e.id); if (was) a.setPlan({ was }); } };
              return (
                <div className="card line" key={e.id}>
                  <button className="title grow when" onClick={show}><time className={e.due ? 'warn' : ''}>{past && !day ? 'Overdue' : !day && e.due ? `${daysTo(e.at, now)} day${daysTo(e.at, now) > 1 ? 's' : ''}` : e.allDay ? 'All day' : clock(e.at)}</time><span><Rich text={e.title} />{e.due && <small className="warn">{v.calling.some((r) => r.id === e.id) ? 'Reminder' : past ? 'Deadline passed' : 'Deadline'}</small>}{!day && !past && <small>{dayText(e.at, now)}</small>}</span></button>
                  {day && past && !e.due && !e.allDay && <small>Now</small>}
                  {day && !past && <small>{dur(Math.max(1, Math.round((e.at - now) / 60_000)))}</small>}
                </div>
              );
            })}
            <button className="link left" onClick={() => a.setPlan({})}>Add an event or fixed time</button>
          </div>
        </section>
        {byTag.length > 0 && <section className="card panel"><h3>Open tasks by tag <button className="link" onClick={() => openTag(null)}>Tags</button></h3><Bars rows={byTag} /></section>}
        <section className="card panel"><h3>{weekDone ? `${weekDone} done in the last 7 days` : 'Nothing done in the last 7 days'} <button className="link" onClick={() => go('done')}>Summary</button></h3><Days days={week} unit="done" /></section>
      </div>
    </div>
  </>;
}
