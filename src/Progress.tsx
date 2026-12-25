import type { Task } from './types';
import { progress } from './logic';

/** How much of a task's estimated time has been put in, including a block that is running. */
export function Progress({ t, now }: { t: Task; now: number }) {
  const pct = progress(t, now);
  return (
    <span className="progress" role="img" aria-label={`${pct}% of the estimated time done`}>
      <span className="track"><i style={{ width: `${pct}%` }} /></span><span>{pct}%</span>
    </span>
  );
}
