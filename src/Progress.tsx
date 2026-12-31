import type { Task } from './types';
import { progress } from './logic';

/** How much of the block under way is done. */
export function Progress({ t, now }: { t: Task; now: number }) {
  const pct = progress(t, now);
  return (
    <span className="progress" role="img" aria-label={`${pct}% of this block done`}>
      <span className="track"><i style={{ width: `${pct}%` }} /></span><span>{pct}%</span>
    </span>
  );
}
