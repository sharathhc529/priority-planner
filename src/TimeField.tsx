import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Icon } from './Icon';
import { Sheet } from './Sheet';

const two = (n: number) => String(n).padStart(2, '0');
export const nice = (v: string) => {
  const [h, m] = v.split(':').map(Number);
  return `${h % 12 || 12}:${two(m)} ${h < 12 ? 'am' : 'pm'}`;
};

/** A time, chosen on a clock face. The value is "HH:MM" in 24-hour form, or empty. */
export function TimeField({ id, label, value, onChange }: { id?: string; label: string; value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" id={id} className="field" aria-label={`${label}: ${value ? nice(value) : 'not set'}`} onClick={() => setOpen(true)}>
      <span className={value ? '' : 'faint'}>{value ? nice(value) : 'Pick a time'}</span><Icon name="now" />
    </button>
    {open && <Clock label={label} start={value} close={() => setOpen(false)} set={(v) => { onChange(v); setOpen(false); }} />}
  </>;
}

function Clock({ label, start, close, set }: { label: string; start: string; close: () => void; set: (v: string) => void }) {
  const [time, setTime] = useState(() => {
    if (start) { const [h, m] = start.split(':').map(Number); return { h, m }; }
    return { h: (new Date().getHours() + 1) % 24, m: 0 };
  });
  const [step, setStep] = useState<'h' | 'm'>('h');
  const press = useRef<{ x: number; y: number; fine: boolean } | null>(null);
  const pm = time.h >= 12, hours = step === 'h';
  const setHour = (h12: number, after = pm) => setTime((t) => ({ ...t, h: (h12 % 12) + (after ? 12 : 0) }));

  const read = (e: PointerEvent<SVGSVGElement>) => {
    const b = e.currentTarget.getBoundingClientRect();
    const deg = (Math.atan2(e.clientX - b.left - b.width / 2, b.top + b.height / 2 - e.clientY) * 180 / Math.PI + 360) % 360;
    if (hours) setHour(Math.round(deg / 30));
    else {
      // A tap lands on a five-minute mark. Dragging picks any minute.
      const n = press.current!.fine ? Math.round(deg / 6) : Math.round(deg / 30) * 5;
      setTime((t) => ({ ...t, m: n % 60 }));
    }
  };
  const key = (e: KeyboardEvent) => {
    const d = ['ArrowUp', 'ArrowRight'].includes(e.key) ? 1 : ['ArrowDown', 'ArrowLeft'].includes(e.key) ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    setTime((t) => (hours ? { ...t, h: (t.h + d + 24) % 24 } : { ...t, m: (t.m + d + 60) % 60 }));
  };
  const angle = (hours ? (time.h % 12) * 30 : time.m * 6) * Math.PI / 180;
  const at = (a: number, r: number) => [120 + Math.sin(a) * r, 120 - Math.cos(a) * r];
  const [hx, hy] = at(angle, 90);

  return (
    <Sheet label={label} close={close}>
      <div className="clock">
        <div className="reading">
          <button type="button" aria-pressed={hours} aria-label="Set the hour" onClick={() => setStep('h')}>{time.h % 12 || 12}</button><span>:</span>
          <button type="button" aria-pressed={!hours} aria-label="Set the minutes" onClick={() => setStep('m')}>{two(time.m)}</button>
          <div className="seg"><button type="button" aria-pressed={!pm} onClick={() => setHour(time.h, false)}>am</button><button type="button" aria-pressed={pm} onClick={() => setHour(time.h, true)}>pm</button></div>
        </div>
        <svg viewBox="0 0 240 240" role="slider" tabIndex={0} aria-label={hours ? 'Hour' : 'Minutes'} aria-valuemin={0} aria-valuemax={hours ? 23 : 59} aria-valuenow={hours ? time.h : time.m} aria-valuetext={nice(`${time.h}:${time.m}`)} onKeyDown={key}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); press.current = { x: e.clientX, y: e.clientY, fine: false }; read(e); }}
          onPointerMove={(e) => { const p = press.current; if (!p) return; if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > 8) p.fine = true; if (p.fine) read(e); }}
          onPointerUp={() => { press.current = null; if (hours) setStep('m'); }} onPointerCancel={() => { press.current = null; }}>
          <circle cx="120" cy="120" r="118" className="face" />
          <line x1="120" y1="120" x2={hx} y2={hy} className="hand" /><circle cx="120" cy="120" r="4" className="knob" /><circle cx={hx} cy={hy} r="19" className="knob" />
          {Array.from({ length: 12 }, (_, i) => {
            const n = hours ? i || 12 : i * 5, [x, y] = at(i * Math.PI / 6, 90);
            return <text key={i} x={x} y={y} className={(hours ? time.h % 12 === i : time.m === i * 5) ? 'on' : ''}>{hours ? n : two(n)}</text>;
          })}
        </svg>
        <p>{hours ? 'Tap the hour' : 'Tap the minutes, or drag for an exact minute'}</p>
        <div className="row"><button type="button" className="btn grow" onClick={close}>Cancel</button><button type="button" className="btn green grow" onClick={() => set(`${two(time.h)}:${two(time.m)}`)}>Set {nice(`${time.h}:${time.m}`)}</button></div>
      </div>
    </Sheet>
  );
}
