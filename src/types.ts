export type Status = 'priority' | 'stored' | 'done';
/** One of the four built-in tags. */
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
  /** When it is planned to be done. A deadline is the last moment, this is the chosen one. */
  at?: number | null;
  /** When it was put away in the archive. It is still 'stored', but out of every list, count and plan until it is brought back. */
  archived?: number | null;
  /** Chosen built-in tag. Without one, the task places itself. */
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
export interface FixedEvent extends Base {
  type: 'event';
  at: number;
  /** Without one, it lasts half an hour. */
  end?: number;
  allDay?: boolean;
  place?: string | null;
  note?: string | null;
  /** Minutes before to warn. -1 means no warning, and none given means 10. */
  warn?: number;
  /** The appointment times it was booked from. */
  from?: string;
  /** Everything Google Calendar was last sent. calSync keeps the short form that older versions compare. */
  sent?: string | null;
}

/** Times other people can book. Each booking becomes an event of its own. */
export interface Slots extends Base {
  type: 'slots';
  windows: { from: number; to: number }[];
  minutes: number;
  /** Break between them. */
  gap: number;
  place?: string | null;
}

/** Something that comes round again, such as a premium or a renewal. */
export interface Repeat extends Base {
  type: 'repeat';
  /** When it is next due. It stays there, overdue if need be, until it is marked done. */
  next: number;
  /** The date the plan counts from. */
  first: number;
  every: 'week' | 'month' | 'quarter' | 'half' | 'year' | 'once';
  /** Same date, same weekday in the same week of the month, or that weekday in the last week. */
  rule: 'date' | 'nth' | 'last';
  /** Days before to start reminding. */
  before: number;
  amount?: string | null;
  /** Set only when one that happens once is finished. */
  doneAt: number | null;
  /** Each time it was done: when, the date it was due, and the amount then. */
  log: { at: number; due: number; amount?: string | null }[];
  /** What Google Calendar was last sent. Kept apart from calSync, which older versions would clear. */
  sent?: string | null;
}

/** A thought that isn't a task yet. Its title is its first line. */
export interface Note extends Base {
  type: 'note';
  text: string;
  colour?: string;
  /** When its month began: when it was made, last edited, or kept. */
  kept?: number;
}

/** The sheet for one day. Its id comes from the date, so two devices always mean the same one. */
export interface Day extends Base {
  type: 'day';
  /** Such as 2027-01-31, in local time. */
  date: string;
  /** Ids of the tasks chosen. An empty place in shoulds is ''. */
  must: string | null;
  shoulds: string[];
  step: string;
  good: string;
  habits: string[];
  ticked: string[];
  plan: { at: string; text: string }[];
  /** Tomorrow's calendar was checked. */
  looked: boolean;
  /** Notes caught that day that are staying notes. */
  kept: string[];
}

export type Item = Task | FixedEvent | Repeat | Slots | Note | Day;

/** What a store must do. The screens know nothing else about storage. */
export interface Store {
  mode: 'local' | 'cloud' | 'drive';
  subscribe(onItems: (items: Item[]) => void, onError: (message: string) => void): () => void;
  put(items: Item[]): void;
}
