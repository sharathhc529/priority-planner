import { plain, Rich, TitleBox } from '../Rich';
import { useEffect, useState } from 'react';
import type { Actions } from '../App';
import type { Kind, Task, Quad } from '../types';
import { boxOf } from '../boxes';
import { clock, inArchive, newTask, toField } from '../logic';
import { KindTabs } from '../KindTabs';
import { BoxPicker, TagPicker } from '../TagPicker';
import { tagsOf } from '../tags';
import { keepChoice, lastChoice, type Calendar } from '../calendar';
import { TimeField } from '../TimeField';
import { Icon } from '../Icon';
import { Sheet } from '../Sheet';
import { nextAt } from '../todo';
import { useLimit } from '../limit';
import { KINDS } from './Waiting';

const DRAFT = 'now.draft';
const readDraft = () => { try { return localStorage.getItem(DRAFT) ?? ''; } catch { return ''; } };
const keepDraft = (t: string) => { try { t ? localStorage.setItem(DRAFT, t) : localStorage.removeItem(DRAFT); } catch { /* only a convenience */ } };

/** A finished task isn't edited, only brought back or deleted. Everything else is a form. */
export function TaskForm(p: { title?: string; cal: Calendar; now: number; task?: Task; dest?: 'priority' | 'stored'; tags?: string[]; at?: number; quad?: Quad; all: string[]; a: Actions; full: boolean }) {
  return p.task?.status === 'done' ? <Finished task={p.task} a={p.a} all={p.all} /> : <Form {...p} />;
}

function Finished({ task, a, all }: { task: Task; a: Actions; all: string[] }) {
  const [tags, setTags] = useState(tagsOf(task));
  const close = () => a.setForm(null), at = task.doneAt ?? task.updatedAt;
  return (
    <Sheet label={plain(task.title)} close={close}>
      <div className="top"><button className="mini" aria-label="Close" onClick={close}><Icon name="close" /></button><b><Rich text={task.title} /></b></div>
      <p>Finished {new Date(at).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}, {clock(at)}.</p>
      <div className="acts two">
        <button type="button" onClick={() => { close(); a.toPriority({ ...task, tags }); }}><Icon name="up" />Back to Priority</button>
        <button type="button" onClick={() => { close(); a.restore({ ...task, tags }); }}><Icon name="todo" />Back to your list</button>
      </div>
      <div className="lab">Tags</div>
      <TagPicker all={all} value={tags} onChange={(t) => { setTags(t); a.put({ ...task, tags: t }); }} />
      <button className="btn quiet full" onClick={() => { close(); a.remove(task); }}>Delete task</button>
    </Sheet>
  );
}

function Form({ title: words, task, dest, tags: given, at: begin, quad: box, all, a, full, cal, now }: { at?: number; quad?: Quad; title?: string; tags?: string[]; all: string[]; cal: Calendar; now: number; task?: Task; dest?: 'priority' | 'stored'; a: Actions; full: boolean }) {
  const [title, setTitle] = useState(task?.title ?? (words || readDraft()));
  const [where, setWhere] = useState<'priority' | 'stored'>(task ? (task.status === 'priority' ? 'priority' : 'stored') : dest ?? 'stored');
  const [kind, setKind] = useState<Kind>(task?.kind ?? 'reminder');
  const [tags, setTags] = useState<string[]>(task ? tagsOf(task) : given ?? []);
  const [quad, setQuad] = useState<Quad | null>(task ? task.quad ?? null : box ?? null);
  // One date and time. The tick says whether it is a deadline or when the task will be done.
  const begun = task ? task.due ?? task.at : begin, usual = (d: boolean) => (d ? '18:00' : '09:00');
  const [last, setLast] = useState(Boolean(task?.due));
  const [day, setDay] = useState(begun ? toField(begun).slice(0, 10) : '');
  const [time, setTime] = useState(begun ? toField(begun).slice(11) : '');
  const [own, setOwn] = useState(Boolean(begun));
  // A task with a deadline can also have a time in To Do. It is kept, and can be taken off here.
  const [also, setAlso] = useState(task?.due && task.at ? task.at : null);
  const [on, setOn] = useState(task?.due ? Boolean(task.cal) : lastChoice());
  // A time alone is the next time the clock shows it. A day alone gets a usual hour, until one is picked.
  const pickTime = (v: string) => { setTime(v); setOwn(true); if (!day) setDay(toField(nextAt(v, now)).slice(0, 10)); };
  const pickDay = (v: string) => { setDay(v); if (v) setTime(time || usual(last)); else { setTime(''); setOwn(false); } };
  const pickLast = (v: boolean) => { setLast(v); if (day && !own) setTime(usual(v)); };
  useEffect(() => { if (!task) keepDraft(title); }, [task, title]);
  const [leaving, setLeaving] = useState(false);
  const close = () => a.setForm(null);
  const asks = full && task?.status !== 'priority', most = useLimit();
  const same = (x: number | null) => (x ? new Date(toField(x)).getTime() : null);
  const picked = day ? new Date(`${day}T${time || usual(last)}`).getTime() : null;
  const fields = { title: title.trim() || (task?.title ?? ''), kind, tags, quad, status: where, at: last && day ? also : picked, due: last ? picked : null };
  const edited = Boolean(task && (fields.title !== task.title || where !== task.status || kind !== task.kind || quad !== (task.quad ?? null) || tags.join('\n') !== tagsOf(task).join('\n') || fields.due !== same(task.due) || same(fields.at) !== same(task.at ?? null) || (cal.available && last && day && on !== Boolean(task.cal))));
  /** Closing never throws away changes without asking. */
  const leave = () => (edited && !leaving ? setLeaving(true) : close());
  const withEdits = (): Task => (edited ? { ...task!, ...fields, cal: cal.available ? on && fields.due !== null : task!.cal } : task!);

  const submit = () => {
    if (!title.trim()) return;
    const put = cal.available && on && fields.due !== null;
    if (cal.available && fields.due !== null) keepChoice(on);
    if (put && !cal.ready()) cal.connect();
    if (!task) keepDraft('');
    close();
    if (!task) a.save(newTask({ ...fields, cal: put }));
    else if (edited) a.save(withEdits());
  };

  return (
    <Sheet label={task ? 'Edit task' : 'New task'} close={leave}>
      <form className="form" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <div className="top"><button type="button" className="mini" aria-label="Close" onClick={leave}><Icon name="close" /></button><b>{task ? (inArchive(task) ? 'In the archive' : 'Edit task') : 'Add'}</b></div>
        {!task && <KindTabs on="task" title={title} a={a} />}
        <label className="lab" htmlFor="task-title">{task ? 'Task' : 'What is the first concrete action?'}</label>
        <TitleBox id="task-title" lines={2} max={500} autoFocus={!task} placeholder="Open the doc and type the two job dates" value={title} onChange={setTitle} onEnter={submit} />
        {!task && <small>If you would hesitate before starting it, cut it smaller.</small>}

        <label className="pick prio"><input type="checkbox" checked={where === 'priority'} onChange={(e) => setWhere(e.target.checked ? 'priority' : 'stored')} /><span><b>Priority</b><small className={asks ? 'warn' : ''}>{asks ? 'Full, will ask which one steps aside' : `One of the ${most} that matter now`}</small></span></label>

        {where === 'stored' && <div className="chips" role="group" aria-label="What kind">{KINDS.map(([k, one]) => <button type="button" key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>{one}</button>)}</div>}

        <div className="lab">Tags (optional)</div>
        <TagPicker all={all} value={tags} onChange={setTags} />
        <BoxPicker value={quad} onChange={setQuad} />
        <small>{quad ? boxOf(quad).hint : 'Pick none of these four and the app places it by its deadline.'}</small>

        <label className="lab" htmlFor="task-day">Date and time (optional)</label>
        <div className="pair">
          <input id="task-day" type="date" aria-label="Day" value={day} onChange={(e) => pickDay(e.target.value)} onClick={(e) => { try { e.currentTarget.showPicker(); } catch { /* typing still works */ } }} />
          <TimeField label="Time" value={time} onChange={pickTime} />
        </div>
        <label className="tick"><input type="checkbox" checked={last} onChange={(e) => pickLast(e.target.checked)} />This is a deadline</label>
        <small>{last ? 'It has to be finished by then.' : 'When you will do it. It shows in To Do at that time.'}</small>
        {last && day && also && <p className="also">Also planned in To Do: {new Date(also).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}, {clock(also)} <button type="button" className="link" onClick={() => setAlso(null)}>Remove</button></p>}
        {cal.available && last && day && <label className="tick"><input type="checkbox" checked={on} onChange={(e) => setOn(e.target.checked)} />Add to Google Calendar</label>}
        {day && <button type="button" className="link left" onClick={() => pickDay('')}>Remove date</button>}

        <div className="savebar">
          {leaving && <p className="warn" role="alert">You changed this task. Save it?</p>}
          <div className="row">{leaving && <button type="button" className="btn grow" onClick={close}>Discard</button>}{task && !leaving && <button type="button" className="btn danger" onClick={() => { close(); a.remove(task); }}>Delete</button>}{task && !leaving && <button type="button" className="btn" onClick={() => { close(); if (inArchive(task)) a.unarchive(withEdits()); else a.archive(withEdits()); }}>{inArchive(task) ? 'Bring back' : 'Archive'}</button>}<button className="btn dark grow" disabled={!title.trim()}>{task ? 'Save' : 'Save it'}</button></div>
        </div>
      </form>
    </Sheet>
  );
}
