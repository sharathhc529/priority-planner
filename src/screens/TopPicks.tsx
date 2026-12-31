import { Fragment } from 'react';
import { plain } from '../Rich';
import type { ScreenProps } from '../App';
import type { Task } from '../types';
import { dueText, dur, isRunning, minutesDone } from '../logic';
import { useLimit } from '../limit';
import { Icon } from '../Icon';
import { OrderPicker, plannedText, sorted, useOrder } from '../order';
import { Sortable } from '../Sortable';
import { TabIcon } from '../TabIcon';
import { TaskRow } from '../TaskRow';

/** The few that matter now. They sit on Now, right above everything that can wait. */
export function TopPicks({ v, now, a, up }: Pick<ScreenProps, 'v' | 'now' | 'a'> & { up?: string }) {
  const max = useLimit(), n = v.priority.length, spare = Math.max(0, max - n), many = max > 10, order = useOrder(), rest = sorted(v.priority.filter((t) => !isRunning(t)), order);
  /** Whatever is worth saying about it, or nothing at all. */
  const meta = (t: Task) => {
    const done = minutesDone(t), says = [t.id === up && <span className="good">Up now</span>, t.due && <span className="warn">{dueText(t.due, now)}</span>, plannedText(t, order, now) && <span>{plannedText(t, order, now)}</span>, v.paused.includes(t) && <span>paused{done > 0 && `, ${dur(done)} worked`}</span>].filter(Boolean);
    return says.length ? <>{says.map((s, i) => <Fragment key={i}>{i > 0 && ', '}{s}</Fragment>)}</> : undefined;
  };
  return <section id="priority" className="parked">
    <h3><span><TabIcon name="priority" size={20} />Priority <b className="count">{n} of {max}</b></span>
      {v.priority.length + v.stored.length > 1 && <OrderPicker />}
      <button className="mini" aria-label="Add to Priority" onClick={() => a.setForm({ dest: 'priority' })}><Icon name="plus" /></button></h3>
    <div className="slots" role="img" aria-label={`${n} of ${max} slots used, ${v.inProgress} in progress`}>{many ? [['on', v.inProgress], ['half', n - v.inProgress], ['', spare]].map(([c, w]) => Number(w) > 0 && <i key={c} className={String(c)} style={{ flex: Number(w) }} />)
      : Array.from({ length: Math.max(max, n) }, (_, i) => <i key={i} className={i < v.inProgress ? 'on' : i < n ? 'half' : ''} />)}</div>
    {rest.length > 0 && <Sortable items={rest} onMove={a.move} fixed={order !== 'mine'} render={(t, handle) => (
      <TaskRow t={t} now={now} a={a} handle={handle} bar={v.paused.includes(t)} mark={t.due && t.due - now < 2 * 86_400_000 ? 'hot' : t.id === up ? 'up' : undefined} meta={meta(t)}>
        <button className="mini" aria-label={`Take out of Priority: ${plain(t.title)}`} title="Take out of Priority" onClick={() => a.toStored(t)}><Icon name="down" /></button>
      </TaskRow>)} />}
    <p className="hint left">{!spare ? 'Priority is full. Adding another will ask which one to take out. You can change how many fit in Settings.' : `${spare} open slot${spare > 1 ? 's' : ''}. ${v.stored.length ? 'Tap the up arrow on a task below to fill one.' : 'Add a task to fill one.'}`}</p>
  </section>;
}
