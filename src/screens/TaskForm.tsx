import { plain, Rich, TitleBox } from '../Rich';
import { useEffect, useState } from 'react';
import type { Actions } from '../App';
import type { Kind, Task } from '../types';
import { clock, dur, newTask, startOfDay, toField } from '../logic';
import { TaskActions } from '../TaskRow';
import { KindTabs } from '../KindTabs';
import { TagPicker } from '../TagPicker';
import { tagsOf } from '../tags';
import { keepChoice, lastChoice, type Calendar } from '../calendar';
import { TimeField } from '../TimeField';
import { Icon } from '../Icon';
import { Sheet } from '../Sheet';
import { nextAt } from '../todo';
import { KINDS } from './Stored';

const DRAFT = 'now.draft';
const readDraft = () => { try { return localStorage.getItem(DRAFT) ?? ''; } catch { return ''; } };
const keepDraft = (t: string) => { try { t ? localStorage.setItem(DRAFT, t) : localStorage.removeItem(DRAFT); } catch { /* only a convenience */ } };

/** A finished task isn't edited, only brought back or deleted. Everything else is a form. */
export function TaskForm(p: { title?: string; cal: Calendar; now: number; task?: Task; dest?: 'priority' | 'stored'; tags?: string[]; at?: number; all: string[]; a: Actions; full: boolean }) {
  return p.task?.status === 'done' ? <Finished task={p.task} a={p.a} all={p.all} /> : <Form {...p} />;
}

function Finished({ task, a, all }: { task: Task; a: Actions; all: string[] }) {
  const [tags, setTags] = useState(tagsOf(task));
  const close = () => a.setForm(null), at = task.doneAt ?? task.updatedAt;
  return (
    <Sheet label={plain(task.title)} close={close}>
      <div className="top"><button className="mini" aria-label="Close" onClick={close}><Icon name="close" /></button><b><Rich text={task.title} /></b></div>
      <p>Finished {new Date(at).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}, {clock(at)}.</p>
      <TaskActions t={task} a={a} after={close} get={() => ({ ...task, tags })} />
      <div className="lab">Tags</div>
      <TagPicker all={all} value={tags} onChange={(t) => { setTags(t); a.put({ ...task, tags: t }); }} />
      <button className="btn quiet full" onClick={() => { close(); a.remove(task); }}>Delete task</button>
    </Sheet>
  );
}

function Form({ title: words, task, dest, tags: given, at: begin, all, a, full, cal, now }: { at?: number; title?: string; tags?: string[]; all: string[]; cal: Calendar; now: number; task?: Task; dest?: 'priority' | 'stored'; a: Actions; full: boolean }) {
  const [title, setTitle] = useState(task?.title ?? (words || readDraft()));
  const [minutes, setMinutes] = useState(task?.minutes ?? 15);
  const [where, setWhere] = useState<'priority' | 'stored'>(task ? (task.status === 'priority' ? 'priority' : 'stored') : dest ?? 'stored');
  const [kind, setKind] = useState<Kind>(task?.kind ?? 'reminder');
  const [tags, setTags] = useState<string[]>(task ? tagsOf(task) : given ?? []);
  const [day, setDay] = useState(task?.due ? toField(task.due).slice(0, 10) : '');
  const [time, setTime] = useState(task?.due ? toField(task.due).slice(11) : '');
  const plan = task ? task.at : begin;
  const [doDay, setDoDay] = useState(plan ? toField(plan).slice(0, 10) : '');
  const [doTime, setDoTime] = useState(plan ? toField(plan).slice(11) : '');
  const [on, setOn] = useState(task?.due ? Boolean(task.cal) : lastChoice());
  // A time alone is the next time the clock shows it. A day alone starts at nine.
  const pickDoTime = (v: string) => { setDoTime(v); if (!doDay) setDoDay(toField(nextAt(v, now)).slice(0, 10)); };
  const pickDoDay = (v: string) => { setDoDay(v); setDoTime(v ? doTime || '09:00' : ''); };
  // A time alone means its next occurrence. A day alone means that evening.
  const pickTime = (v: string) => {
    setTime(v);
    if (!day) setDay(toField(startOfDay(now) + (new Date(`${toField(now).slice(0, 10)}T${v}`).getTime() > now ? 0 : 36 * 3_600_000)).slice(0, 10));
  };
  const pickDay = (v: string) => { setDay(v); setTime(v ? time || '18:00' : ''); };
  useEffect(() => { if (!task) keepDraft(title); }, [task, title]);
  const [leaving, setLeaving] = useState(false);
  const close = () => a.setForm(null);
  const asks = full && !task;
  const times = [15, 30, 60, 120];
  if (!times.includes(minutes)) times.push(minutes);
  times.sort((x, y) => x - y);

  const fields = { title: title.trim() || (task?.title ?? ''), minutes, kind, tags, at: doDay ? new Date(`${doDay}T${doTime || '09:00'}`).getTime() : null, due: day ? new Date(`${day}T${time || '18:00'}`).getTime() : null };
  const edited = Boolean(task && (fields.title !== task.title || minutes !== task.minutes || kind !== task.kind || tags.join('\n') !== tagsOf(task).join('\n') || fields.due !== task.due || fields.at !== (task.at ? new Date(toField(task.at)).getTime() : null) || (cal.available && day && on !== Boolean(task.cal))));
  /** Closing never throws away changes without asking. */
  const leave = () => (edited && !leaving ? setLeaving(true) : close());
  const withEdits = (): Task => ({ ...task!, ...fields, cal: cal.available ? on && fields.due !== null : task!.cal });

  const submit = () => {
    if (!title.trim()) return;
    const put = cal.available && on && fields.due !== null;
    if (cal.available && fields.due !== null) keepChoice(on);
    if (put && !cal.ready()) cal.connect();
    if (!task) keepDraft('');
    close();
    if (!task) a.save(newTask({ ...fields, status: where, cal: put }));
    else if (edited) a.save(withEdits());
  };

  return (
    <Sheet label={task ? 'Edit task' : 'New task'} close={leave}>
      <form className="form" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <div className="top"><button type="button" className="mini" aria-label="Close" onClick={leave}><Icon name="close" /></button><b>{task ? (task.status === 'priority' ? 'In Priority' : 'In Parked') : 'Add'}</b></div>
        {!task && <KindTabs on="task" title={title} a={a} />}
        {task && <TaskActions t={task} a={a} after={close} get={withEdits} />}
        <label className="lab" htmlFor="task-title">{task ? 'Task' : 'What is the first concrete action?'}</label>
        <TitleBox id="task-title" lines={2} max={500} autoFocus={!task} placeholder="Open the doc and type the two job dates" value={title} onChange={setTitle} onEnter={submit} />
        {!task && <small>If you would hesitate before starting it, cut it smaller.</small>}

        <div className="lab">How long</div>
        <div className="seg">{times.map((m) => <button type="button" key={m} aria-pressed={minutes === m} onClick={() => setMinutes(m)}>{dur(m)}{m === 120 && '+'}</button>)}</div>

        {!task && <>
        <div className="lab">Where it goes</div>
        <label className="pick"><input type="radio" name="dest" checked={where === 'stored'} onChange={() => setWhere('stored')} /><span><b>Parked</b><small>Safe, waiting, not today's job</small></span></label>
        <label className="pick"><input type="radio" name="dest" checked={where === 'priority'} onChange={() => setWhere('priority')} /><span><b>Priority</b>
          <small className={asks ? 'warn' : ''}>{asks ? 'Full, will ask which one steps aside' : 'One of your three'}</small></span></label>
        </>}

        {where === 'stored' && <div className="chips" role="group" aria-label="What kind">{KINDS.map(([k, one]) => <button type="button" key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>{one}</button>)}</div>}

        <div className="lab">Tags (optional)</div>
        <TagPicker all={all} value={tags} onChange={setTags} />

        <label className="lab" htmlFor="task-at">When will you do it? (shows in To Do)</label>
        <div className="pair">
          <input id="task-at" type="date" aria-label="Day to do it" value={doDay} onChange={(e) => pickDoDay(e.target.value)} onClick={(e) => { try { e.currentTarget.showPicker(); } catch { /* typing still works */ } }} />
          <TimeField label="Time to do it" value={doTime} onChange={pickDoTime} />
        </div>
        {doDay && <button type="button" className="link left" onClick={() => pickDoDay('')}>Remove time</button>}

        <label className="lab" htmlFor="task-due">Deadline (optional)</label>
        <div className="pair">
          <input id="task-due" type="date" aria-label="Deadline day" value={day} onChange={(e) => pickDay(e.target.value)} onClick={(e) => { try { e.currentTarget.showPicker(); } catch { /* typing still works */ } }} />
          <TimeField label="Deadline time" value={time} onChange={pickTime} />
        </div>
        {day && <button type="button" className="link left" onClick={() => pickDay('')}>Remove deadline</button>}
        {cal.available && day && <label className="tick"><input type="checkbox" checked={on} onChange={(e) => setOn(e.target.checked)} />Add to Google Calendar</label>}

        <div className="savebar">
          {leaving && <p className="warn" role="alert">You changed this task. Save it?</p>}
          <div className="row">{leaving && <button type="button" className="btn grow" onClick={close}>Discard</button>}{task && !leaving && <button type="button" className="btn danger" onClick={() => { close(); a.remove(task); }}>Delete</button>}<button className="btn dark grow" disabled={!title.trim()}>{task ? 'Save changes' : 'Save it'}</button></div>
        </div>
      </form>
    </Sheet>
  );
}
