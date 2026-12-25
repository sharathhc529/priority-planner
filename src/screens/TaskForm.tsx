import { useEffect, useState } from 'react';
import type { Actions } from '../App';
import type { Kind, Task } from '../types';
import { dur, newTask } from '../logic';
import { Icon } from '../Icon';
import { Sheet } from '../Sheet';
import { KINDS } from './Stored';

const DRAFT = 'now.draft';
const readDraft = () => { try { return localStorage.getItem(DRAFT) ?? ''; } catch { return ''; } };
const keepDraft = (t: string) => { try { t ? localStorage.setItem(DRAFT, t) : localStorage.removeItem(DRAFT); } catch { /* only a convenience */ } };
/** The value a datetime-local field wants, in local time. */
const toField = (t: number) => new Date(t - new Date(t).getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

export function TaskForm({ task, dest, a, full }: { task?: Task; dest?: 'priority' | 'stored'; a: Actions; full: boolean }) {
  const [title, setTitle] = useState(task?.title ?? readDraft());
  const [minutes, setMinutes] = useState(task?.minutes ?? 15);
  const [where, setWhere] = useState<'priority' | 'stored'>(task ? (task.status === 'priority' ? 'priority' : 'stored') : dest ?? 'stored');
  const [kind, setKind] = useState<Kind>(task?.kind ?? 'reminder');
  const [due, setDue] = useState(task?.due ? toField(task.due) : '');
  useEffect(() => { if (!task) keepDraft(title); }, [task, title]);
  const close = () => a.setForm(null);
  const asks = full && task?.status !== 'priority';
  const times = [15, 30, 60, 120];
  if (!times.includes(minutes)) times.push(minutes);
  times.sort((x, y) => x - y);

  const submit = () => {
    if (!title.trim()) return;
    const fields = { title: title.trim(), minutes, kind, due: due ? new Date(due).getTime() : null, status: where };
    if (!task) keepDraft('');
    close();
    a.save(task ? { ...task, ...fields, run: where === 'priority' ? task.run : null } : newTask(fields));
  };

  return (
    <Sheet label={task ? 'Edit task' : 'New task'} close={close}>
      <form className="form" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <div className="top"><button type="button" className="mini" aria-label="Close" onClick={close}><Icon name="close" /></button><b>{task ? 'Edit task' : 'New task'}</b></div>
        <label className="lab" htmlFor="task-title">What is the first concrete action?</label>
        <textarea id="task-title" rows={2} autoFocus placeholder="Open the doc and type the two job dates" value={title} onChange={(e) => setTitle(e.target.value)}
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
        <input id="task-due" type="datetime-local" value={due} onChange={(e) => setDue(e.target.value)} />

        <button className="btn dark full" disabled={!title.trim()}>Save it</button>
        {task && <button type="button" className="btn quiet full" onClick={() => { close(); a.remove(task); }}>Delete task</button>}
      </form>
    </Sheet>
  );
}
