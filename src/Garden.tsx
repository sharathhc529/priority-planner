import type { Task } from './types';
import { BLOCK, minutesDone, used } from './logic';

/** Petal, heart, how many petals, and how wide each one is. */
const FLOWERS = [['#F58A6B', '#FFD98A', 6, 3.1], ['#FFD25E', '#9A5B1E', 10, 2], ['#C9A9F2', '#FFF3C4', 5, 3.6], ['#FFF6EC', '#F7BE3B', 8, 2.4], ['#F7A8C4', '#B23A66', 6, 3.1]] as const;
const MOST = 12, GROUND = 172;
const step = (g: number, from: number, to: number) => Math.min(1, Math.max(0, (g - from) / (to - from)));

/** How far each plant has grown. One plant is 15 minutes of the task. */
export function plants(t: Task, now: number) {
  const done = minutesDone(t) + used(t, now) / 60_000, whole = Math.max(t.minutes, minutesDone(t) + (t.run?.minutes ?? 0));
  const n = Math.max(1, Math.ceil(whole / BLOCK)), grown = Math.min(n, done / BLOCK), at = Math.min(n - 1, Math.floor(grown));
  return { n, at, bloomed: Math.floor(grown + 1e-6), growth: Array.from({ length: n }, (_, i) => Math.min(1, Math.max(0, grown - i))) };
}

function Plant({ g, kind, live }: { g: number; kind: number; live: boolean }) {
  const [petal, heart, n, wide] = FLOWERS[kind % FLOWERS.length], tall = 4 + 34 * step(g, 0, 0.85), open = step(g, 0.72, 1);
  const leaf = (from: number, up: number, side: number) => { const s = step(g, from, from + 0.2); return s > 0 && <path key={from} d="M0 0C4-6 11-6 14-3 10 2 4 3 0 0z" fill="#7FC08F" transform={`translate(0 ${-tall * up}) scale(${side * s} ${s})`} />; };
  return <>
    <ellipse cx="0" cy="1" rx="8" ry="3" fill="#5B4630" />
    {g > 0 && <g className={live ? 'sway' : undefined}>
      <path d={`M0 0Q${kind % 2 ? 3 : -3} ${-tall / 2} 0 ${-tall}`} stroke="#8FCB9D" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      {g < 0.3 && <path d="M0 0C-1-4-6-5-8-3-6 0-3 1 0 0 1-4 6-5 8-3 6 0 3 1 0 0z" fill="#A9DDB4" transform={`translate(0 ${-tall})`} />}
      {leaf(0.2, 0.35, 1)}{leaf(0.38, 0.55, -1)}{leaf(0.55, 0.72, 1)}
      {open > 0 && <g transform={`translate(0 ${-tall}) scale(${0.3 + 0.7 * open})`}>
        {Array.from({ length: n }, (_, i) => <ellipse key={i} cx="0" cy="-6" rx={wide * (0.4 + 0.6 * open)} ry="5" fill={petal} transform={`rotate(${(360 / n) * i})`} />)}
        <circle r="3.4" fill={heart} />
      </g>}
    </g>}
  </>;
}

/** The sun crosses the sky as the block runs, while the task grows below it, one plant for every 15 minutes. */
export function Garden({ t, now, share, over }: { t: Task; now: number; share: number; over: boolean }) {
  const { n, at, growth } = plants(t, now), first = Math.max(0, Math.min(at - MOST + 3, n - MOST)), shown = growth.slice(first, first + MOST);
  const gap = Math.min(40, 288 / shown.length), size = Math.min(1, gap / 24), seed = [...t.id].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7);
  const a = Math.PI * (1 - share), x = 170 + 146 * Math.cos(a), y = GROUND - 140 * Math.sin(a), arc = Math.PI * 143;
  return (
    <svg className="garden" viewBox="0 0 340 192" aria-hidden="true">
      <defs><radialGradient id="glow"><stop offset="0" stopColor="#FFE08A" stopOpacity=".55" /><stop offset="1" stopColor="#FFE08A" stopOpacity="0" /></radialGradient></defs>
      <path d={`M24 ${GROUND}A146 140 0 01316 ${GROUND}`} fill="none" stroke="#fff" strokeOpacity=".22" strokeWidth="2" strokeDasharray="1 8" strokeLinecap="round" />
      <path d={`M24 ${GROUND}A146 140 0 01316 ${GROUND}`} fill="none" stroke="#FFD98A" strokeOpacity=".8" strokeWidth="2.5" strokeLinecap="round" strokeDasharray={`${share * arc} ${arc * 2}`} opacity={share > 0.005 ? 1 : 0} />
      <g className="sun" style={{ transform: `translate(${x}px, ${y}px)` }}><circle r="30" fill="url(#glow)" /><circle r="10.5" fill="#FFD25E" /></g>
      <path d={`M-600 ${GROUND + 8}C-200 ${GROUND + 4} 40 ${GROUND - 8} 170 ${GROUND - 8}S540 ${GROUND + 4} 940 ${GROUND + 8}V400H-600z`} fill="#1E3D2C" />
      {shown.map((g, i) => <g key={first + i} transform={`translate(${170 + (i - (shown.length - 1) / 2) * gap} ${GROUND - 4}) scale(${size})`}><Plant g={g} kind={seed + first + i} live={first + i === at && !over} /></g>)}
      {over && Array.from({ length: 12 }, (_, i) => <ellipse key={i} className="petal" cx={20 + ((i * 83) % 300)} cy="-6" rx="2.6" ry="4.4" fill={FLOWERS[(seed + i) % FLOWERS.length][0]} style={{ animationDelay: `${(i * 0.37) % 2.4}s` }} />)}
    </svg>
  );
}
