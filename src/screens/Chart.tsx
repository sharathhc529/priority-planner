import { plain, Rich } from '../Rich';
import { useRef, useState, type PointerEvent } from 'react';
import type { ScreenProps } from '../App';
import type { Quad, Task } from '../types';
import { dueText, quadOf } from '../logic';
import { Header } from '../Header';
import { Icon } from '../Icon';
import { Sheet } from '../Sheet';
import { TaskActions } from '../TaskRow';

const BOXES: [Quad, string, string][] = [
  ['do', 'Do first', 'Important and urgent'],
  ['plan', 'Plan it', 'Important, not urgent'],
  ['quick', 'Quick or hand over', 'Urgent, less important'],
  ['later', 'Later or drop', 'Neither'],
];

/** The priority chart: every open task in one of four boxes, by importance and urgency. */
export function ChartScreen({ v, now, a, openBell }: ScreenProps) {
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
    <Header icon="chart" title="Chart" sub="What matters, and what can't wait." settings={openBell} add={() => a.setForm({})} />
    <div className="matrix">
      <span className="axis top-l">Urgent</span><span className="axis top-r">Not urgent</span>
      {BOXES.map(([q, name, hint]) => {
        const mine = tasks.filter((t) => quadOf(t, now) === q);
        return (
          <section key={q} data-quad={q} className={`quad ${q} ${drag?.over === q ? 'over' : ''}`} aria-label={`${name}: ${hint}`}>
            <h2>{name} <small>{mine.length}</small></h2><p>{hint}</p>
            {mine.map((t) => (
              <div key={t.id} className={`card chip-task ${drag?.id === t.id ? 'lifted' : ''}`} style={drag?.id === t.id ? { transform: `translate(${drag.dx}px,${drag.dy}px)` } : undefined}>
                <button className="title grow" onClick={() => setOpen(t)}><Rich text={t.title} />{t.due && <small className={t.due < now ? 'warn' : ''}>{dueText(t.due, now)}</small>}</button>
                <button className="grip" aria-label={`Drag ${plain(t.title)} to another box`} onPointerDown={(e) => down(e, t)} onPointerMove={move} onPointerUp={() => up(t)} onPointerCancel={() => setDrag(null)} onClick={() => setOpen(t)}><Icon name="grip" /></button>
              </div>
            ))}
            {!mine.length && <p className="empty">Nothing here</p>}
          </section>
        );
      })}
    </div>
    <p className="note">Tasks place themselves at first: your three priorities count as important, and anything due within two days as urgent. Drag one, or tap it, to decide for yourself.</p>
    {open && (
      <Sheet label={plain(open.title)} close={() => setOpen(null)}>
        <div className="top"><button className="mini" aria-label="Close" onClick={() => setOpen(null)}><Icon name="close" /></button><b className="grow"><Rich text={open.title} /></b><button className="link" onClick={() => { a.setForm({ task: open }); setOpen(null); }}>Edit</button></div>
        <TaskActions t={open} a={a} after={() => setOpen(null)} />
        <div className="lab">Its place on the chart</div>
        {BOXES.map(([q, name, hint]) => (
          <label className="pick" key={q}><input type="radio" name="quad" checked={quadOf(open, now) === q} onChange={() => { place(open, q); setOpen(null); }} /><span><b>{name}</b><small>{hint}</small></span></label>
        ))}
      </Sheet>
    )}
  </>;
}
