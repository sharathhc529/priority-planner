import { plain } from '../Rich';
import { useState } from 'react';
import type { ScreenProps } from '../App';
import type { Kind } from '../types';
import { age, dueText } from '../logic';
import { TabIcon } from '../TabIcon';
import { Icon } from '../Icon';
import { Sortable } from '../Sortable';
import { TaskRow } from '../TaskRow';

export const KINDS: [Kind, string, string][] = [['idea', 'Idea', 'Ideas'], ['reminder', 'To do', 'To do'], ['someday', 'Someday', 'Someday']];

const FEW = 6;
/** Everything that can wait, at the foot of Now. Anything with a date coming is marked. */
export function Parked({ v, now, a, up }: Pick<ScreenProps, 'v' | 'now' | 'a'> & { up?: string }) {
  const [q, setQ] = useState(''), [kind, setKind] = useState<Kind | null>(null), [all, setAll] = useState(false), [look, setLook] = useState(false);
  const shown = v.stored.filter((t) => (!kind || t.kind === kind) && plain(t.title).toLowerCase().includes(q.trim().toLowerCase())), list = all || q ? shown : shown.slice(0, FEW);
  return <section id="parked" className="parked">
    <h3><span><TabIcon name="stored" size={20} />Parked <b className="count">{v.stored.length}</b></span>
      {v.stored.length > 3 && <button className="mini" aria-label="Search parked" aria-expanded={look} onClick={() => { setLook(!look); setQ(''); }}><Icon name={look ? 'close' : 'search'} /></button>}
      <button className="mini" aria-label="Park a new task" onClick={() => a.setForm({ dest: 'stored' })}><Icon name="plus" /></button></h3>
    {look && <input type="search" aria-label="Search parked tasks" placeholder="Search parked" value={q} autoFocus onChange={(e) => setQ(e.target.value)} />}
    {v.stored.length > 0 && <div className="chips">
      <button aria-pressed={!kind} onClick={() => setKind(null)}>All</button>
      {KINDS.map(([k, , many]) => { const n = v.stored.filter((t) => t.kind === k).length; return n > 0 && <button key={k} aria-pressed={kind === k} onClick={() => setKind(kind === k ? null : k)}>{many} <small>{n}</small></button>; })}
    </div>}
    <Sortable items={list} onMove={a.move} render={(t, handle) => { const soon = t.due && t.due - now < 2 * 86_400_000; return (
        <TaskRow t={t} now={now} a={a} handle={handle} mark={soon ? 'hot' : t.id === up ? 'up' : undefined} meta={<>{t.id === up && <span className="good">Up now, </span>}{t.due && <span className="warn">{dueText(t.due, now)}, </span>}{KINDS.find(([k]) => k === t.kind)?.[1]}, {age(t.updatedAt, now)}</>}>
          <button className="mini" aria-label={`Move to Priority: ${plain(t.title)}`} title="Move to Priority" onClick={() => a.toPriority(t)}><Icon name="up" /></button>
        </TaskRow>); }} />
    {list.length < shown.length && <button className="dashed" onClick={() => setAll(true)}>Show all {shown.length}</button>}
    {!shown.length && <p className="empty">{v.stored.length ? 'Nothing matches. Try another word, or tap All.' : 'Nothing parked. Anything that is not for today can wait here.'}</p>}
  </section>;
}
