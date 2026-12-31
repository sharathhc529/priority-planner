import { plain } from './Rich';
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { Icon } from './Icon';

type Row = { id: string; title: string };
type Drag = { id: string; from: number; to: number; dy: number; size: number };

/** A list whose rows can be dragged by their handle, with a finger, a mouse, or the arrow keys. */
export function Sortable<T extends Row>({ items, onMove, render, fixed }: { /** Sorted by something else, so there is no order to drag. */ fixed?: boolean; items: T[]; onMove: (id: string, before: T | null, after: T | null) => void; render: (item: T, handle: ReactNode) => ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const live = useRef<{ mids: number[]; startY: number; y: number; timer: number } | null>(null);
  // Holds the dropped order until the store reports it back, so rows don't jump.
  const [order, setOrder] = useState<string[] | null>(null);
  useEffect(() => setOrder(null), [items]);
  useEffect(() => () => clearInterval(live.current?.timer), []);
  const rows = order ? [...items].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)) : items;

  const drop = (id: string, from: number, to: number) => {
    if (from === to) return;
    const rest = rows.filter((r) => r.id !== id);
    setOrder([...rest.slice(0, to).map((r) => r.id), id, ...rest.slice(to).map((r) => r.id)]);
    onMove(id, rest[to - 1] ?? null, rest[to] ?? null);
  };
  const follow = () => {
    const l = live.current;
    if (!l) return;
    const page = l.y + scrollY;
    setDrag((d) => {
      if (!d) return d;
      const at = l.mids[d.from] + page - l.startY;
      const to = l.mids.filter((m, i) => i !== d.from && m < at).length;
      return { ...d, dy: page - l.startY, to };
    });
  };
  const down = (e: PointerEvent, id: string, from: number) => {
    if (e.button || rows.length < 2) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rects = [...box.current!.children].map((c) => c.getBoundingClientRect());
    live.current = {
      mids: rects.map((r) => r.top + scrollY + r.height / 2), startY: e.clientY + scrollY, y: e.clientY,
      // Scrolls a long list when the row is held near the top or bottom.
      timer: window.setInterval(() => {
        const y = live.current!.y, step = y < 90 ? -9 : y > innerHeight - 130 ? 9 : 0;
        if (step) { scrollBy(0, step); follow(); }
      }, 16),
    };
    const gap = rects[1].top - rects[0].bottom;
    setDrag({ id, from, to: from, dy: 0, size: rects[from].height + gap });
  };
  const end = (keep: boolean) => {
    if (!live.current) return;
    clearInterval(live.current.timer);
    live.current = null;
    if (drag && keep) drop(drag.id, drag.from, drag.to);
    setDrag(null);
  };
  const key = (e: KeyboardEvent, id: string, i: number) => {
    const to = e.key === 'ArrowUp' ? i - 1 : e.key === 'ArrowDown' ? i + 1 : -1;
    if (to < 0 || to >= rows.length) return;
    e.preventDefault();
    drop(id, i, to);
  };

  return (
    <div className={`list ${drag ? 'sorting' : ''}`} ref={box}>
      {rows.map((r, i) => {
        let shift = 0;
        if (drag) {
          if (r.id === drag.id) shift = drag.dy;
          else if (i > drag.from && i <= drag.to) shift = -drag.size;
          else if (i < drag.from && i >= drag.to) shift = drag.size;
        }
        const handle = (
          <button type="button" className="grip" aria-label={`Move ${plain(r.title)}. Drag, or use the up and down arrow keys.`} onPointerDown={(e) => down(e, r.id, i)}
            onPointerMove={(e) => { if (live.current) { live.current.y = e.clientY; follow(); } }} onPointerUp={() => end(true)} onPointerCancel={() => end(false)} onKeyDown={(e) => key(e, r.id, i)}><Icon name="grip" /></button>
        );
        return <div key={r.id} className={`row-wrap ${drag?.id === r.id ? 'held' : ''}`} style={shift ? { transform: `translateY(${shift}px)` } : undefined}>{render(r, fixed ? null : handle)}</div>;
      })}
    </div>
  );
}
