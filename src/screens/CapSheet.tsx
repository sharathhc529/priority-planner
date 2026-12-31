import { Rich } from '../Rich';
import { useState } from 'react';
import type { Actions, ScreenProps } from '../App';
import type { Task } from '../types';
import { dueText, isRunning } from '../logic';
import { Sheet } from '../Sheet';

export function CapSheet({ task, start, old, v, now, a }: { start?: boolean; old: boolean; task: Task; v: ScreenProps['v']; now: number; a: Actions }) {
  // Offers the least pressing one first: not running, and no deadline.
  const [id, setId] = useState(() => [...v.priority].sort((x, y) => Number(!!x.run) - Number(!!y.run) || (y.due ?? Infinity) - (x.due ?? Infinity) || y.createdAt - x.createdAt)[0]?.id);
  const out = v.priority.find((t) => t.id === id);
  return (
    <Sheet label="Priority is full" close={() => a.stepAside(task)}>
      <h2>Priority is full</h2>
      <p>You want to {start ? 'start' : 'add'} <strong>“<Rich text={task.title} />”</strong>. Pick one to take out of Priority. It stays on your list.</p>
      {v.priority.map((t) => (
        <label className="pick" key={t.id}><input type="radio" name="demote" checked={id === t.id} onChange={() => setId(t.id)} />
          <span><b><Rich text={t.title} /></b><small className={t.due ? 'warn' : ''}>{isRunning(t) ? 'Running now' : t.due ? dueText(t.due, now) : 'No deadline'}</small></span></label>
      ))}
      <button className="btn green full" disabled={!out} onClick={() => out && a.swap(task, out, start)}>{start ? 'Take it out and start' : 'Take it out'}</button>
      <button className="btn quiet full" onClick={() => a.stepAside(task)}>{old ? 'Cancel, change nothing' : 'Add the new one outside Priority'}</button>
    </Sheet>
  );
}
