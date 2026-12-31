import type { Item } from './types';
import { WORDS } from './words';

/** Picks words nobody here has had yet. Once all are used, the ones seen longest ago come round first. */
export function pickSpark(items: Item[], random = Math.random) {
  const seen = new Map<number, number>();
  for (const i of items) if (i.type === 'task' && i.spark != null) seen.set(i.spark, Math.max(seen.get(i.spark) ?? 0, i.createdAt));
  const fresh = WORDS.map((_, n) => n).filter((n) => !seen.has(n));
  if (fresh.length) return fresh[Math.floor(random() * fresh.length)];
  const oldest = [...seen].filter(([n]) => n < WORDS.length).sort((a, b) => a[1] - b[1]).slice(0, 30);
  return oldest[Math.floor(random() * oldest.length)][0];
}

const seedOf = (id: string) => { let h = 2166136261; for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
/** The same task always gives the same numbers, so its picture never changes. */
function dice(seed: number) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// sky top, sky bottom, far, near, light, accent
const PALETTES = [
  ['#1F3B5C', '#F2A65A', '#4A5F7F', '#1B2A3D', '#FFE3B0', '#E4572E'], ['#CFE8E4', '#F9F1DC', '#7FB0A5', '#2C4D38', '#FFFFFF', '#E07A5F'],
  ['#2B1E4F', '#C86B98', '#6A4B8B', '#1D1436', '#FFD6E8', '#FFB84D'], ['#8EC5E8', '#EAF6FB', '#5E93B8', '#22506F', '#FFFFFF', '#F25F4C'],
  ['#F7D488', '#FBF3DD', '#D99A4E', '#7A3E1D', '#FFFFFF', '#2A7F78'], ['#0F2A33', '#2F7F79', '#1E5258', '#081A20', '#D8F3DC', '#F4B942'],
  ['#F4B6A6', '#FCE9D9', '#C9705F', '#5B2A3C', '#FFF7EC', '#2F6690'], ['#121B2E', '#33466E', '#273656', '#0A101D', '#F5F0D7', '#FF8552'],
  ['#BFD98A', '#F6F7DC', '#86AF55', '#37582A', '#FFFFFF', '#D1495B'], ['#5B2333', '#F28F5B', '#8F3B45', '#2E1019', '#FFE7C2', '#3AAFA9'],
];
type Draw = (r: () => number, p: string[]) => string;
const W = 320, H = 180;
const n = (v: number) => v.toFixed(1);
const span = (r: () => number, a: number, b: number) => a + r() * (b - a);
const many = (k: number, f: (i: number) => string) => Array.from({ length: Math.round(k) }, (_, i) => f(i)).join('');
const dot = (x: number, y: number, r: number, c: string, o = 1) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${c}" opacity="${o}"/>`;
const shape = (d: string, c: string, o = 1) => `<path d="${d}" fill="${c}" opacity="${o}"/>`;
const line = (d: string, c: string, w: number, o = 1) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${n(w)}" stroke-linecap="round" stroke-linejoin="round" opacity="${o}"/>`;
const sun = (r: () => number, p: string[], y = 70) => { const x = span(r, 60, 260), s = span(r, 16, 28); return dot(x, y, s * 1.9, p[4], 0.18) + dot(x, y, s * 1.4, p[4], 0.28) + dot(x, y, s, p[4]); };
const stars = (r: () => number, p: string[], k: number, below = 110) => many(k, () => dot(r() * W, r() * below, span(r, 0.5, 1.6), p[4], 0.85));
/** A rolling edge, filled down to the bottom. */
const hills = (r: () => number, base: number, rise: number, c: string, o = 1) => {
  const a = r() * 6, b = r() * 6, f = span(r, 0.012, 0.024);
  let d = `M0 ${H}`;
  for (let x = 0; x <= W; x += 8) d += `L${x} ${n(base - Math.sin(x * f + a) * rise - Math.sin(x * f * 2.3 + b) * rise * 0.35)}`;
  return shape(`${d}L${W} ${H}Z`, c, o);
};

const SCENES: Draw[] = [
  // Mountains and a path to the flag
  (r, p) => { const top = span(r, 130, 200), y = span(r, 34, 52); return sun(r, p, 56) + shape(`M${n(top - 150)} 180L${n(top - 70)} ${n(y + 42)}L${n(top - 30)} 110L${n(top + 40)} ${n(y + 52)}L${n(top + 160)} 180Z`, p[2], 0.7) + shape(`M${n(top - 110)} 180L${n(top)} ${n(y)}L${n(top + 120)} 180Z`, p[3]) + shape(`M${n(top - 22)} ${n(y + 27)}L${n(top)} ${n(y)}L${n(top + 24)} ${n(y + 27)}L${n(top + 9)} ${n(y + 21)}L${n(top - 3)} ${n(y + 31)}L${n(top - 12)} ${n(y + 22)}Z`, p[4]) + line(`M${n(top)} ${n(y)}v-17`, p[4], 1.6) + shape(`M${n(top)} ${n(y - 17)}l13 5l-13 5Z`, p[5]) + line(`M${n(top - 30)} 180Q${n(top + 34)} 152 ${n(top - 8)} 126T${n(top + 4)} ${n(y + 38)}`, p[4], 2, 0.75); },
  // A sailing boat on layered waves
  (r, p) => { const x = span(r, 100, 220), y = 112; return sun(r, p, 58) + hills(r, 118, 4, p[2], 0.6) + shape(`M${n(x - 26)} ${y}h52l-11 15h-31Z`, p[3]) + line(`M${n(x)} ${y}V48`, p[3], 2.2) + shape(`M${n(x + 3)} 50Q${n(x + 34)} 82 ${n(x + 27)} 106H${n(x + 3)}Z`, p[4]) + shape(`M${n(x - 3)} 60Q${n(x - 24)} 86 ${n(x - 22)} 106H${n(x - 3)}Z`, p[5]) + hills(r, 128, 5, p[2]) + hills(r, 146, 6, p[3], 0.75) + hills(r, 164, 5, p[3]); },
  // A city waking up
  (r, p) => { let x = -6, s = stars(r, p, 26, 70) + sun(r, p, 50); while (x < W) { const w = span(r, 20, 40), h = span(r, 46, 122); s += shape(`M${n(x)} 180v${n(-h)}h${n(w)}V180Z`, r() > 0.5 ? p[3] : p[2]); for (let a = 5; a < w - 6; a += 8) for (let b = 8; b < h - 8; b += 11) if (r() > 0.45) s += `<rect x="${n(x + a)}" y="${n(180 - h + b)}" width="4" height="5.5" rx=".6" fill="${r() > 0.8 ? p[5] : p[4]}" opacity=".9"/>`; x += w + span(r, 1, 5); } return s; },
  // Balloons at different heights
  (r, p) => sun(r, p, 60) + hills(r, 150, 9, p[2], 0.7) + hills(r, 166, 7, p[3]) + many(4, (i) => { const x = 46 + i * 74 + span(r, -14, 14), y = span(r, 34, 96), s = span(r, 13, 25), c = i % 2 ? p[5] : p[3]; return shape(`M${n(x)} ${n(y + s * 1.5)}C${n(x - s * 1.5)} ${n(y + s * 0.4)} ${n(x - s)} ${n(y - s)} ${n(x)} ${n(y - s)}S${n(x + s * 1.5)} ${n(y + s * 0.4)} ${n(x)} ${n(y + s * 1.5)}Z`, c) + shape(`M${n(x)} ${n(y + s * 1.5)}C${n(x - s * 0.5)} ${n(y + s * 0.4)} ${n(x - s * 0.4)} ${n(y - s)} ${n(x)} ${n(y - s)}S${n(x + s * 0.5)} ${n(y + s * 0.4)} ${n(x)} ${n(y + s * 1.5)}Z`, p[4], 0.65) + `<rect x="${n(x - s * 0.2)}" y="${n(y + s * 1.7)}" width="${n(s * 0.4)}" height="${n(s * 0.32)}" rx="1.5" fill="${p[3]}"/>`; }),
  // One tree, grown branch by branch
  (r, p) => { let s = '', leaves = ''; const grow = (x: number, y: number, a: number, len: number, w: number) => { const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len; s += line(`M${n(x)} ${n(y)}L${n(x2)} ${n(y2)}`, p[3], w); if (len < 9) { leaves += dot(x2, y2, span(r, 3, 6.5), r() > 0.35 ? p[2] : p[5], 0.88); return; } grow(x2, y2, a - span(r, 0.25, 0.6), len * span(r, 0.68, 0.8), w * 0.68); grow(x2, y2, a + span(r, 0.25, 0.6), len * span(r, 0.68, 0.8), w * 0.68); }; const x = span(r, 110, 210); grow(x, 156, -1.57 + span(r, -0.08, 0.08), 32, 7); return sun(r, p, 60) + hills(r, 158, 5, p[2], 0.6) + s + leaves + hills(r, 168, 4, p[3]); },
  // A lighthouse and its beam
  (r, p) => { const x = span(r, 70, 130); return stars(r, p, 40) + shape(`M${n(x)} 58L320 ${n(span(r, 6, 26))}V${n(span(r, 84, 112))}Z`, p[4], 0.32) + shape(`M${n(x - 11)} 142L${n(x - 7)} 66h14L${n(x + 11)} 142Z`, p[4]) + shape(`M${n(x - 9.6)} 116l1-16h17.2l1 16ZM${n(x - 7.8)} 84l.8-14h14l.8 14Z`, p[5]) + `<rect x="${n(x - 6)}" y="52" width="12" height="13" fill="${p[4]}"/>` + shape(`M${n(x - 9)} 52L${n(x)} 42L${n(x + 9)} 52Z`, p[5]) + shape(`M0 180V150Q${n(x)} 126 ${n(x + 58)} 152L${n(x + 84)} 180Z`, p[3]) + hills(r, 158, 4, p[2], 0.85) + hills(r, 170, 4, p[3], 0.8); },
  // A rocket leaving a planet
  (r, p) => { const x = span(r, 180, 230), y = span(r, 52, 74); return stars(r, p, 60, 170) + dot(48, 176, 74, p[2]) + dot(30, 156, 9, p[3], 0.5) + dot(78, 140, 6, p[3], 0.5) + `<ellipse cx="48" cy="150" rx="112" ry="15" fill="none" stroke="${p[5]}" stroke-width="3" opacity=".75" transform="rotate(-12 48 150)"/>` + line(`M96 140Q${n(x - 60)} 132 ${n(x - 12)} ${n(y + 14)}`, p[4], 3, 0.5) + `<g transform="translate(${n(x)} ${n(y)}) rotate(52)">` + shape('M0 -27C12 -15 12 8 7 17H-7C-12 8 -12 -15 0 -27Z', p[4]) + shape('M-8 6L-17 20L-6 16ZM8 6L17 20L6 16Z', p[5]) + dot(0, -5, 4.6, p[3]) + shape('M-5 18Q0 38 5 18Z', p[5]) + '</g>'; },
  // Paper boats finding the light
  (r, p) => sun(r, p, 46) + many(9, (i) => line(`M${n(span(r, -10, 60))} ${88 + i * 10}h${n(span(r, 120, 280))}`, i % 3 ? p[2] : p[4], 2, 0.5)) + many(3, (i) => { const x = 66 + i * 88 + span(r, -12, 12), y = 108 + i * 18, s = 0.8 + i * 0.35; return `<g transform="translate(${n(x)} ${n(y)}) scale(${n(s)})">` + shape('M-26 0H26L15 14H-15Z', i === 2 ? p[5] : p[4]) + shape('M-14 0L0 -21L14 0Z', i === 2 ? p[5] : p[4], 0.82) + line('M0 -21V0', p[3], 1, 0.5) + '</g>'; }),
  // A kite and its long tail
  (r, p) => { const x = span(r, 170, 250), y = span(r, 34, 58); return many(4, () => { const a = r() * W, b = span(r, 18, 84); return dot(a, b, 11, p[4], 0.7) + dot(a + 13, b + 3, 8, p[4], 0.7) + dot(a - 13, b + 3, 7, p[4], 0.7); }) + line(`M${n(x)} ${n(y + 26)}Q${n(x - 34)} ${n(y + 70)} 92 148`, p[3], 1.2) + `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(span(r, 14, 34))})">` + shape('M0 -28L20 0L0 32L-20 0Z', p[5]) + shape('M0 -28L20 0H0ZM0 32L-20 0H0Z', p[2]) + '</g>' + many(5, (i) => dot(x - 8 - i * 5, y + 40 + i * 11, 2.6, i % 2 ? p[5] : p[2])) + hills(r, 156, 9, p[2]) + hills(r, 168, 6, p[3]) + dot(92, 139, 4.6, p[3]) + line('M92 144v14M92 148l7 -5M92 148l-6 5M92 158l-5 9M92 158l5 9', p[3], 2.6); },
  // Dunes and a small caravan of footprints
  (r, p) => { let trail = ''; for (let i = 0; i < 16; i++) trail += `<ellipse cx="${n(70 + i * 11)}" cy="${n(164 - i * 3.1 - Math.sin(i * 0.7) * 4)}" rx="${n(3 - i * 0.12)}" ry="${n(1.6 - i * 0.06)}" fill="${p[4]}" opacity=".85"/>`; return sun(r, p, 52) + hills(r, 112, 16, p[2], 0.55) + hills(r, 132, 14, p[2]) + hills(r, 156, 10, p[3]) + trail + dot(251, 100, 3.6, p[5]) + line('M251 104v11', p[5], 3.4); },
  // Seedlings, each a little taller
  (r, p) => sun(r, p, 48) + `<rect y="146" width="320" height="34" fill="${p[3]}"/>` + many(7, (i) => { const x = 34 + i * 42, h = 12 + i * 11 + span(r, -4, 6), b = span(r, -6, 6), y = 146 - h; return line(`M${x} 146Q${n(x + b)} ${n(146 - h / 2)} ${n(x + b / 2)} ${n(y)}`, p[2], 2.8) + many(1 + i / 2, (k) => { const q = y + 8 + k * 15, s = 6 + i * 0.7; return shape(`M${n(x)} ${n(q)}q${n(s)} ${n(-s * 1.1)} ${n(s * 2)} ${n(-s * 0.3)}q${n(-s)} ${n(s * 0.9)} ${n(-s * 2)} ${n(s * 0.3)}ZM${n(x)} ${n(q + 5)}q${n(-s)} ${n(-s * 1.1)} ${n(-s * 2)} ${n(-s * 0.3)}q${n(s)} ${n(s * 0.9)} ${n(s * 2)} ${n(s * 0.3)}Z`, p[2]); }) + (i > 3 ? many(6, (k) => dot(x + b / 2 + Math.cos(k) * 5.4, y + Math.sin(k * 1.05) * 5.4, 3.6, p[5])) + dot(x + b / 2, y, 3.4, p[4]) : ''); }),
  // Stairs up to an open door
  (r, p) => { const k = 8, sx = span(r, 30, 60), w = 22; return stars(r, p, 34) + many(k, (i) => shape(`M${n(sx + i * w)} 180V${n(164 - i * 11)}h${n(W)}V180Z`, i % 2 ? p[3] : p[2], 0.9)) + `<rect x="${n(sx + k * w - 2)}" y="26" width="40" height="${n(164 - (k - 1) * 11 - 26)}" rx="20" fill="${p[4]}"/>` + shape(`M${n(sx + k * w + 38)} 40l15 8v43h-15Z`, p[5]) + shape(`M${n(sx + k * w)} 87L${n(sx + 40)} 180H${n(sx + 120)}L${n(sx + k * w + 36)} 87Z`, p[4], 0.2); },
  // A constellation being joined up
  (r, p) => { const pts = Array.from({ length: 8 }, (_, i) => [28 + i * 37 + span(r, -11, 11), span(r, 28, 118)]); return stars(r, p, 90, 170) + line(`M${pts.map((q) => q.map(n).join(' ')).join('L')}`, p[5], 1.8, 0.85) + pts.map(([x, y]) => dot(x, y, 7, p[4], 0.25) + dot(x, y, 3.4, p[4])).join('') + hills(r, 158, 11, p[2], 0.8) + hills(r, 170, 6, p[3]); },
  // Rings on still water
  (r, p) => { const x = span(r, 90, 230); return `<rect y="78" width="320" height="102" fill="${p[2]}"/>` + sun(r, p, 50) + many(8, (i) => `<ellipse cx="${n(x)}" cy="130" rx="${n(10 + i * 21)}" ry="${n(3 + i * 6.4)}" fill="none" stroke="${i % 2 ? p[4] : p[3]}" stroke-width="${n(2.6 - i * 0.2)}" opacity="${n(1 - i * 0.1)}"/>`) + dot(x, 104, 5, p[5]) + many(3, (i) => dot(x + (i - 1) * 12, 118 - Math.abs(i - 1) * -3, 1.9, p[4])); },
  // A bridge to the other side
  (r, p) => { const t = span(r, 44, 60); return sun(r, p, 54) + hills(r, 140, 10, p[2], 0.6) + `<rect x="78" y="${n(t)}" width="8" height="${n(180 - t)}" fill="${p[3]}"/><rect x="234" y="${n(t)}" width="8" height="${n(180 - t)}" fill="${p[3]}"/>` + line(`M0 118Q40 112 82 ${n(t)}Q160 ${n(t + 104)} 238 ${n(t)}Q280 112 320 118`, p[5], 2.6) + many(19, (i) => { const x = 90 + i * 8, u = (x - 82) / 156, y = t * (1 - u) ** 2 + 2 * u * (1 - u) * (t + 104) + t * u * u; return line(`M${x} ${n(y)}V122`, p[3], 0.9); }) + `<rect y="120" width="320" height="7" fill="${p[3]}"/>` + hills(r, 162, 5, p[2]) + hills(r, 172, 3, p[3]); },
  // Birds over the hills
  (r, p) => sun(r, p, 66) + hills(r, 124, 15, p[2], 0.5) + hills(r, 144, 13, p[2]) + hills(r, 164, 9, p[3]) + many(8, (i) => { const x = 62 + Math.abs(i - 3) * 9 + i * 26, y = 26 + Math.abs(i - 3) * 9 + span(r, -3, 3), s = span(r, 6, 10); return line(`M${n(x - s)} ${n(y - s * 0.4)}Q${n(x - s * 0.4)} ${n(y - s * 0.7)} ${n(x)} ${n(y)}Q${n(x + s * 0.4)} ${n(y - s * 0.7)} ${n(x + s)} ${n(y - s * 0.4)}`, i === 3 ? p[5] : p[3], 2.2); }),
];

/** Draws a task's picture. Only numbers made here go into it, never the task's own text. */
export function picture(id: string, spark: number) {
  const seed = seedOf(id), r = dice(seed), p = PALETTES[seed % PALETTES.length], g = `s${seed}`;
  // Neighbouring numbers get different scenes.
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${p[0]}"/><stop offset="1" stop-color="${p[1]}"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#${g})"/>${SCENES[(spark * 7 + (seed >>> 8)) % SCENES.length](r, p)}</svg>`;
}
/** One scene for an idea. A second scene can borrow the first one's colours. */
export function scene(id: string, which: number, coloursOf = id) {
  const seed = seedOf(id), p = PALETTES[seedOf(coloursOf) % PALETTES.length], g = `i${seed}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${p[0]}"/><stop offset="1" stop-color="${p[1]}"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#${g})"/>${SCENES[which % SCENES.length](dice(seed), p)}</svg>`;
}
/** The darkest of an idea's colours, for the words to sit on. */
export const shade = (id: string) => PALETTES[seedOf(id) % PALETTES.length][3];
export const wordsFor = (id: string, spark?: number | null) => WORDS[(spark ?? seedOf(id)) % WORDS.length];
export const sparkOf = (id: string, spark?: number | null) => spark ?? seedOf(id) % WORDS.length;
