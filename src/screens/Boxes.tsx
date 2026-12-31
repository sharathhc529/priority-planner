import { plain, Rich } from '../Rich';
import { useRef, useState, type PointerEvent } from 'react';
import type { ScreenProps } from '../App';
import type { Quad, Task } from '../types';
import { BOXES, boxOf } from '../boxes';
import { dueText, quadOf } from '../logic';
import { Icon } from '../Icon';
import { Sheet } from '../Sheet';
import { TaskRow } from '../TaskRow';

const FEW = 4;
/** The four built-in tags, as boxes to drag tasks between. */
export function Boxes({ v, now, a, see }: Pick<ScreenProps, 'v' | 'now' | 'a'> & { see: (q: Quad) => void }) {
  const [open, setOpen] = useState<Task | null>(null);
  const [drag, setDrag] = useState<{ id: string; dx: number; dy: number; over: Quad | null } | null>(null);
  const from = useRef({ x: 0, y: 0 });
  const tasks = [...v.priority, ...v.stored];
  const place = (t: Task, q: Quad) => { if (quadOf(t, now) !== q || t.quad !== q) a.setQuad(t, q); };

  const down = (e: PointerEvent, t: Task) => {
    if (e.button) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    from.current = { x: e.clientX, y: e.clientY + scrollY };
    setDrag({ id: t.id, dx: 0, dy: 0, over: null });
  };
  const move = (e: PointerEvent) => {
    if (!drag) return;
    if (e.clientY < 80) scrollBy(0, -8); else if (e.clientY > innerHeight - 110) scrollBy(0, 8);
    const box = document.elementsFromPoint(e.clientX, e.clientY).find((n) => n instanceof HTMLElement && n.dataset.quad) as HTMLElement | undefined;
    setDrag({ ...drag, dx: e.clientX - from.current.x, dy: e.clientY + scrollY - from.current.y, over: (box?.dataset.quad as Quad) ?? null });
  };
  const up = (t: Task) => { if (drag?.over && drag.over !== quadOf(t, now)) place(t, drag.over); setDrag(null); };

  return <>
    <div className="matrix">
      <span className="axis top-l">Urgent</span><span className="axis top-r">Not urgent</span>
      {BOXES.map(({ q, name, hint }) => {
        const mine = tasks.filter((t) => quadOf(t, now) === q);
        return (
          <section key={q} data-quad={q} className={`quad ${q} ${drag?.over === q ? 'over' : ''}`} aria-label={`${name}: ${hint}`}>
            <button className="quadname" onClick={() => see(q)}><h2>{name} <small>{mine.length}</small></h2><p>{hint}</p></button>
            {mine.slice(0, FEW).map((t) => (
              <div key={t.id} className={`card chip-task ${drag?.id === t.id ? 'lifted' : ''}`} style={drag?.id === t.id ? { transform: `translate(${drag.dx}px,${drag.dy}px)` } : undefined}>
                <button className="title grow" onClick={() => a.setForm({ task: t })}><Rich text={t.title} />{t.due && <small className={t.due < now ? 'warn' : ''}>{dueText(t.due, now)}</small>}</button>
                <button className="grip" aria-label={`Drag ${plain(t.title)} to another box`} onPointerDown={(e) => down(e, t)} onPointerMove={move} onPointerUp={() => up(t)} onPointerCancel={() => setDrag(null)} onClick={() => setOpen(t)}><Icon name="grip" /></button>
              </div>
            ))}
            {mine.length > FEW && <button className="link left" onClick={() => see(q)}>{mine.length - FEW} more</button>}
            {!mine.length && <p className="empty">Nothing here</p>}
          </section>
        );
      })}
    </div>
    {open && (
      <Sheet label={plain(open.title)} close={() => setOpen(null)}>
        <div className="top"><button className="mini" aria-label="Close" onClick={() => setOpen(null)}><Icon name="close" /></button><b className="grow"><Rich text={open.title} /></b></div>
        <div className="lab">Built-in tag</div>
        {BOXES.map(({ q, name, hint }) => (
          <label className="pick" key={q}><input type="radio" name="quad" checked={quadOf(open, now) === q} onChange={() => { place(open, q); setOpen(null); }} /><span><b>{name}</b><small>{hint}</small></span></label>
        ))}
      </Sheet>
    )}
  </>;
}

/** Everything under one built-in tag. */
export function OneBox({ v, now, a, q }: Pick<ScreenProps, 'v' | 'now' | 'a'> & { q: Quad }) {
  const { name } = boxOf(q), mine = [...v.priority, ...v.stored].filter((t) => quadOf(t, now) === q), idle = mine.filter((t) => t.status !== 'priority');
  return <>
    {mine.length > 0 ? <div className="list">{mine.map((t) => <TaskRow key={t.id} t={t} now={now} a={a} meta={<>{t.due && <span className="warn">{dueText(t.due, now)}, </span>}{t.status === 'priority' ? 'Priority' : 'Not in Priority'}{!t.quad && ', placed by the app'}</>} />)}</div>
      : <button className="dashed tall" onClick={() => a.setForm({ quad: q })}><Icon name="plus" />Add a task to {name}</button>}
    {q === 'later' && idle.length > 0 && <button className="btn full" onClick={() => a.archive(...idle)}><Icon name="stored" />{idle.length > 1 ? `Archive all ${idle.length}` : 'Archive it'}</button>}
    <p className="note"><Icon name="lock" /> This tag is built in, so it can't be renamed or deleted.</p>
  </>;
}
