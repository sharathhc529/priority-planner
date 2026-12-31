import { plain } from '../Rich';
import { useState } from 'react';
import type { ScreenProps } from '../App';
import type { Kind } from '../types';
import { age, dueText } from '../logic';
import { Icon } from '../Icon';
import { Sortable } from '../Sortable';
import { TaskRow } from '../TaskRow';

export const KINDS: [Kind, string, string][] = [['idea', 'Idea', 'Ideas'], ['reminder', 'To do', 'To do'], ['someday', 'Someday', 'Someday']];

const FEW = 6;
/** Every other open task, right under Priority on Now. Anything with a date coming is marked. */
export function Waiting({ v, now, a, up }: Pick<ScreenProps, 'v' | 'now' | 'a'> & { up?: string }) {
  const [q, setQ] = useState(''), [kind, setKind] = useState<Kind | null>(null), [all, setAll] = useState(false), [look, setLook] = useState(false);
  const shown = v.stored.filter((t) => (!kind || t.kind === kind) && plain(t.title).toLowerCase().includes(q.trim().toLowerCase())), list = all || q ? shown : shown.slice(0, FEW);
  return <section id="waiting" className="parked" aria-label="Other tasks">
    {v.stored.length > 0 && <div className="sift"><div className="chips">
      <button aria-pressed={!kind} onClick={() => setKind(null)}>All</button>
      {KINDS.map(([k, , many]) => { const n = v.stored.filter((t) => t.kind === k).length; return n > 0 && <button key={k} aria-pressed={kind === k} onClick={() => setKind(kind === k ? null : k)}>{many} <small>{n}</small></button>; })}
      </div>
      {v.stored.length > 3 && <button className="mini" aria-label="Search these tasks" aria-expanded={look} onClick={() => { setLook(!look); setQ(''); }}><Icon name={look ? 'close' : 'search'} /></button>}
    </div>}
    {look && <input type="search" aria-label="Search these tasks" placeholder="Search your tasks" value={q} autoFocus onChange={(e) => setQ(e.target.value)} />}
    <Sortable items={list} onMove={a.move} render={(t, handle) => { const soon = t.due && t.due - now < 2 * 86_400_000; return (
        <TaskRow t={t} now={now} a={a} handle={handle} mark={soon ? 'hot' : t.id === up ? 'up' : undefined} meta={<>{t.id === up && <span className="good">Up now, </span>}{t.due && <span className="warn">{dueText(t.due, now)}, </span>}{KINDS.find(([k]) => k === t.kind)?.[1]}, {age(t.updatedAt, now)}</>}>
          <button className="mini" aria-label={`Move to Priority: ${plain(t.title)}`} title="Move to Priority" onClick={() => a.toPriority(t)}><Icon name="up" /></button>
        </TaskRow>); }} />
    {list.length < shown.length && <button className="dashed" onClick={() => setAll(true)}>Show all {shown.length}</button>}
    {!shown.length && <p className="empty">{v.stored.length ? 'Nothing matches. Try another word, or tap All.' : 'Every task you have is in Priority.'}</p>}
  </section>;
}
