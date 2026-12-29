export type Status = 'priority' | 'stored' | 'done';
/** A box on the priority chart. */
export type Quad = 'do' | 'plan' | 'quick' | 'later';
export type Kind = 'idea' | 'reminder' | 'someday';

/** A finished stretch of work. */
export interface Block { at: number; min: number }

interface Base {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  /** Set instead of erasing, so anything can be brought back. */
  deletedAt: number | null;
  /** Place in its list after dragging. Without one, the list's usual order applies. */
  pos?: number | null;
  /** When it was last written to the account. The hourly job skips people with nothing new. */
  touched?: number;
  /** Show it on Google Calendar. calSync is what was last sent, calId the calendar it went to. */
  cal?: boolean;
  calSync?: string | null;
  calId?: string | null;
}

export interface Task extends Base {
  type: 'task';
  status: Status;
  kind: Kind;
  minutes: number;
  due: number | null;
  /** Chosen box on the chart. Without one, the task places itself. */
  quad?: Quad | null;
  /** Parts of life it belongs to, such as Office or Home. */
  tags?: string[];
  /** Which words it was given when it was made. */
  spark?: number | null;
  doneAt: number | null;
  blocks: Block[];
  /** The block under way. held is the time already used when it was paused, in milliseconds. */
  run: { startedAt: number; minutes: number; held?: number | null } | null;
}

/** Something at a fixed time, such as a meeting. */
export interface FixedEvent extends Base { type: 'event'; at: number }

export type Item = Task | FixedEvent;

/** What a store must do. The screens know nothing else about storage. */
export interface Store {
  mode: 'local' | 'cloud' | 'drive';
  subscribe(onItems: (items: Item[]) => void, onError: (message: string) => void): () => void;
  put(items: Item[]): void;
}
