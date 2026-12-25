export const VERSION = __VERSION__;
export const BUILT = __BUILT__;
/** Newest first. Add an entry whenever the version in package.json changes. */
export const CHANGES: [string, string[]][] = [
  ['1.1.0', ['Chart tab: tasks by importance and urgency', 'Drag to reorder, and a clock face for times', 'Google Calendar sync', 'Reminders with a knock', 'Done tab with bulk delete', 'Completion bar on each task']],
  ['1.0.0', ['Now, Priority, Doing and Stored', 'Same tasks on phone and web', 'Backup and restore']],
];
