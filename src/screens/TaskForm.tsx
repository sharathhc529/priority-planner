import { useEffect, useState } from 'react';
import type { Actions } from '../App';
import type { Kind, Task } from '../types';
import { dur, newTask, startOfDay } from '../logic';
import { keepChoice, lastChoice, type Calendar } from '../calendar';
import { TimeField } from '../TimeField';
import { Icon } from '../Icon';
import { Spark } from '../Spark';
import { Sheet } from '../Sheet';
import { KINDS } from './Stored';

const DRAFT = 'now.draft';
const readDraft = () => { try { return localStorage.getItem(DRAFT) ?? ''; } catch { return ''; } };
const keepDraft = (t: string) => { try { t ? localStorage.setItem(DRAFT, t) : localStorage.removeItem(DRAFT); } catch { /* only a convenience */ } };
/** The value a datetime-local field wants, in local time. */
const toField = (t: number) => new Date(t - new Date(t).getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

export function TaskForm({ task, dest, a, full, cal, now }: { cal: Calendar; now: number; task?: Task; dest?: 'priority' | 'stored'; a: Actions; full: boolean }) {
  const [title, setTitle] = useState(task?.title ?? readDraft());
  const [minutes, setMinutes] = useState(task?.minutes ?? 15);
  const [where, setWhere] = useState<'priority' | 'stored'>(task ? (task.status === 'priority' ? 'priority' : 'stored') : dest ?? 'stored');
  const [kind, setKind] = useState<Kind>(task?.kind ?? 'reminder');
  const [day, setDay] = useState(task?.due ? toField(task.due).slice(0, 10) : '');
  const [time, setTime] = useState(task?.due ? toField(task.due).slice(11) : '');
  const [on, setOn] = useState(task?.due ? Boolean(task.cal) : lastChoice());
  // A time alone means its next occurrence. A day alone means that evening.
  const pickTime = (v: string) => {
    setTime(v);
    if (!day) setDay(toField(startOfDay(now) + (new Date(`${toField(now).slice(0, 10)}T${v}`).getTime() > now ? 0 : 36 * 3_600_000)).slice(0, 10));
  };
  const pickDay = (v: string) => { setDay(v); setTime(v ? time || '18:00' : ''); };
  useEffect(() => { if (!task) keepDraft(title); }, [task, title]);
  const close = () => a.setForm(null);
  const asks = full && task?.status !== 'priority';
  const times = [15, 30, 60, 120];
  if (!times.includes(minutes)) times.push(minutes);
  times.sort((x, y) => x - y);

  const submit = () => {
    if (!title.trim()) return;
    const fields = { title: title.trim(), minutes, kind, due: day ? new Date(`${day}T${time || '18:00'}`).getTime() : null, status: where };
    const put = cal.available && on && fields.due !== null;
    if (cal.available && fields.due !== null) keepChoice(on);
    if (put && !cal.ready()) cal.connect();
    if (!task) keepDraft('');
    close();
    a.save(task ? { ...task, ...fields, cal: cal.available ? put : task.cal, run: where === 'priority' ? task.run : null } : newTask({ ...fields, cal: put }));
  };

  return (
    <Sheet label={task ? 'Edit task' : 'New task'} close={close}>
      <form className="form" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <div className="top"><button type="button" className="mini" aria-label="Close" onClick={close}><Icon name="close" /></button><b>{task ? 'Edit task' : 'New task'}</b></div>
        {task && <Spark t={task} />}
        <label className="lab" htmlFor="task-title">What is the first concrete action?</label>
        <textarea id="task-title" maxLength={500} rows={2} autoFocus placeholder="Open the doc and type the two job dates" value={title} onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); } }} />
        <small>If you would hesitate before starting it, cut it smaller.</small>

        <div className="lab">How long</div>
        <div className="seg">{times.map((m) => <button type="button" key={m} aria-pressed={minutes === m} onClick={() => setMinutes(m)}>{dur(m)}{m === 120 && '+'}</button>)}</div>

        <div className="lab">Where it goes</div>
        <label className="pick"><input type="radio" name="dest" checked={where === 'stored'} onChange={() => setWhere('stored')} /><span><b>Stored</b><small>Safe, waiting, not today's job</small></span></label>
        <label className="pick"><input type="radio" name="dest" checked={where === 'priority'} onChange={() => setWhere('priority')} /><span><b>Priority</b>
          <small className={asks ? 'warn' : ''}>{asks ? 'Full, will ask which one steps aside' : 'One of your three'}</small></span></label>

        {where === 'stored' && <div className="chips">{KINDS.map(([k, one]) => <button type="button" key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>{one}</button>)}</div>}

        <label className="lab" htmlFor="task-due">Deadline (optional)</label>
        <div className="pair">
          <input id="task-due" type="date" aria-label="Deadline day" value={day} onChange={(e) => pickDay(e.target.value)} onClick={(e) => { try { e.currentTarget.showPicker(); } catch { /* typing still works */ } }} />
          <TimeField label="Deadline time" value={time} onChange={pickTime} />
        </div>
        {day && <button type="button" className="link left" onClick={() => pickDay('')}>Remove deadline</button>}
        {cal.available && day && <label className="tick"><input type="checkbox" checked={on} onChange={(e) => setOn(e.target.checked)} />Add to Google Calendar</label>}

        <button className="btn dark full" disabled={!title.trim()}>Save it</button>
        {task && <button type="button" className="btn quiet full" onClick={() => { close(); a.remove(task); }}>Delete task</button>}
      </form>
    </Sheet>
  );
}
