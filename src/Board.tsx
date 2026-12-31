import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';

type Card = { id: string };
type Spot = { x: number; y: number; h: number };
const HOLD = 260, SLIP = 8, GAP = 10;
const columns = () => (innerWidth >= 1250 ? 4 : innerWidth >= 700 ? 3 : 2);

/**
 * Cards in columns, like notes on a wall. Hold one and drag it to its new place. A mouse can drag straight away, and Alt with the arrow keys works too.
 * The cards stay in the page as they are and only their places change, so a phone never loses the one being held.
 */
export function Board<T extends Card>({ items, onMove, render }: { items: T[]; onMove: (id: string, before: T | null, after: T | null) => void; render: (item: T) => ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [wide, setWide] = useState(0), [tall, setTall] = useState<Record<string, number>>({}), [cols, setCols] = useState(columns);
  const [order, setOrder] = useState<string[] | null>(null), [held, setHeld] = useState<{ id: string; x: number; y: number } | null>(null);
  const live = useRef<{ id: string; x: number; y: number; px: number; py: number; ox: number; oy: number; on: boolean; timer: number; roll: number; order: string[] } | null>(null);
  // Holds the dropped order until the store reports it back.
  useEffect(() => { if (!live.current) setOrder(null); }, [items]);
  const ids = order ? [...order.filter((id) => items.some((i) => i.id === id)), ...items.filter((i) => !order.includes(i.id)).map((i) => i.id)] : items.map((i) => i.id);

  useLayoutEffect(() => {
    const read = () => {
      if (!box.current) return;
      setWide(box.current.clientWidth); setCols(columns());
      const next: Record<string, number> = {};
      for (const el of box.current.children) next[(el as HTMLElement).dataset.card!] = (el as HTMLElement).offsetHeight;
      setTall((t) => (Object.keys(next).length === Object.keys(t).length && Object.keys(next).every((k) => t[k] === next[k]) ? t : next));
    };
    read();
    const w = new ResizeObserver(read);
    w.observe(box.current!);
    for (const el of box.current!.children) w.observe(el);
    return () => w.disconnect();
  }, [items]);

  const width = Math.max(0, (wide - GAP * (cols - 1)) / cols);
  const layout = (l: string[]) => { const foot = Array(cols).fill(0), at = new Map<string, Spot>(); l.forEach((id, n) => { const c = n % cols, h = tall[id] ?? 0; at.set(id, { x: c * (width + GAP), y: foot[c], h }); foot[c] += h + GAP; }); return { at, height: Math.max(0, ...foot) - GAP }; };
  const { at, height } = layout(ids);

  /** What a move needs from the latest drawing. */
  const seen = useRef({ items, onMove, layout });
  seen.current = { items, onMove, layout };

  useEffect(() => {
    const follow = () => {
      const l = live.current;
      if (!l?.on || !box.current) return;
      const b = box.current.getBoundingClientRect(), s = seen.current, x = l.px - b.left - l.ox, y = l.py - b.top - l.oy;
      setHeld({ id: l.id, x, y });
      // Tries it in every place and takes the nearest. Nothing depends on the path, so it can't flicker between two.
      const rest = l.order.filter((id) => id !== l.id), was = l.order.indexOf(l.id);
      let to = was, best = Infinity;
      for (let n = 0; n <= rest.length; n++) {
        const spot = s.layout([...rest.slice(0, n), l.id, ...rest.slice(n)]).at.get(l.id)!, far = Math.hypot(spot.x - x, spot.y - y) - (n === was ? 6 : 0);
        if (far < best) { best = far; to = n; }
      }
      if (to === was) return;
      const next = [...rest.slice(0, to), l.id, ...rest.slice(to)];
      l.order = next; setOrder(next);
    };
    const lift = () => {
      const l = live.current;
      if (!l || l.on) return;
      l.on = true; clearTimeout(l.timer);
      navigator.vibrate?.(12);
      l.roll = window.setInterval(() => { const y = live.current?.py ?? 300, by = y < 90 ? -9 : y > innerHeight - 130 ? 9 : 0; if (by) scrollBy(0, by); follow(); }, 16);
      follow();
    };
    raise.current = lift;
    const move = (e: globalThis.PointerEvent) => {
      const l = live.current;
      if (!l) return;
      l.px = e.clientX; l.py = e.clientY;
      if (l.on) return follow();
      if (Math.hypot(l.px - l.x, l.py - l.y) < SLIP) return;
      // A finger that moves before the hold is scrolling. A mouse is dragging.
      if (e.pointerType === 'mouse') lift(); else { clearTimeout(l.timer); live.current = null; }
    };
    const end = (keep: boolean) => {
      const l = live.current;
      if (!l) return;
      clearTimeout(l.timer); clearInterval(l.roll); live.current = null;
      if (!l.on) return;
      setHeld(null);
      // The click that follows a drag must not open the note.
      const stop = (c: MouseEvent) => { c.stopPropagation(); c.preventDefault(); };
      addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => removeEventListener('click', stop, { capture: true }), 60);
      const s = seen.current, n = l.order.indexOf(l.id), get = (i: number) => s.items.find((x) => x.id === l.order[i]) ?? null;
      if (keep && s.items.findIndex((x) => x.id === l.id) !== n) s.onMove(l.id, get(n - 1), get(n + 1)); else setOrder(null);
    };
    const up = () => end(true), off = () => end(false), esc = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') off(); };
    // Once a card is lifted, the finger moves the card and not the page.
    const hold = (e: TouchEvent) => { if (live.current?.on) e.preventDefault(); };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', off); addEventListener('keydown', esc); addEventListener('touchmove', hold, { passive: false });
    return () => { off(); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', off); removeEventListener('keydown', esc); removeEventListener('touchmove', hold); };
  }, []);
  const raise = useRef<() => void>(() => {});

  const down = (e: PointerEvent<HTMLElement>, id: string) => {
    if (e.button || !e.isPrimary || items.length < 2 || (e.target as HTMLElement).closest('[data-still]')) return;
    const r = e.currentTarget.getBoundingClientRect();
    live.current = { id, x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, ox: e.clientX - r.left, oy: e.clientY - r.top, on: false, timer: e.pointerType === 'mouse' ? 0 : window.setTimeout(() => raise.current(), HOLD), roll: 0, order: ids };
  };
  const key = (e: KeyboardEvent, id: string) => {
    const i = ids.indexOf(id), by = !e.altKey ? 0 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : 0, to = i + by;
    if (!by) return;
    e.preventDefault();
    if (to < 0 || to >= ids.length) return;
    const rest = items.filter((x) => x.id !== id);
    onMove(id, rest[to - 1] ?? null, rest[to] ?? null);
  };

  const hole = held && at.get(held.id);
  return <div className={`wall ${held ? 'moving' : ''} ${wide ? 'ready' : ''}`} ref={box} style={{ height }} onContextMenu={(e) => { if (live.current) e.preventDefault(); }}>
    {items.map((i) => { const up = held?.id === i.id, s = up ? held : at.get(i.id)!; return (
      <div key={i.id} data-card={i.id} data-place={ids.indexOf(i.id)} className={up ? 'flying' : ''} style={{ width, transform: `translate(${s.x}px, ${s.y}px)` }} onPointerDown={(e) => down(e, i.id)} onKeyDown={(e) => key(e, i.id)}>{render(i)}</div>); })}
    {hole && <i className="hole" style={{ width, height: hole.h, transform: `translate(${hole.x}px, ${hole.y}px)` }} />}
  </div>;
}
