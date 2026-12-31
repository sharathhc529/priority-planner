import { useState } from 'react';
import { MOST, setLimit, useLimit } from './limit';

export function LimitPicker() {
  const n = useLimit(), [text, setText] = useState<string | null>(null);
  const type = (v: string) => { setText(v); const x = Number(v); if (v && x >= 1 && x <= MOST) setLimit(x); };
  return <div className="slotpick">
    <label className="lab" htmlFor="limit">Priority: how many tasks at a time</label>
    <div className="limit">
      <button type="button" className="btn square" aria-label="One fewer" disabled={n <= 1} onClick={() => { setText(null); setLimit(n - 1); }}>−</button>
      <input id="limit" type="number" inputMode="numeric" min={1} max={MOST} value={text ?? n} onChange={(e) => type(e.target.value)} onBlur={() => setText(null)} />
      <button type="button" className="btn square" aria-label="One more" disabled={n >= MOST} onClick={() => { setText(null); setLimit(n + 1); }}>+</button>
    </div>
    <small>Set on this device. Lowering it moves nothing out of Priority.</small>
  </div>;
}
