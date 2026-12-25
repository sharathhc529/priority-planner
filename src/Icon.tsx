const PATHS = {
  now: <><circle cx="9.5" cy="9.5" r="7" /><path d="M9.5 5.5v4l2.5 2" /></>,
  priority: <path d="M4 5h11M4 9.5h11M4 14h7" />,
  doing: <><circle cx="9.5" cy="9.5" r="7" /><path d="M9.5 9.5V3.2a6.3 6.3 0 015.5 3.2z" fill="currentColor" stroke="none" /></>,
  stored: <path d="M3 6.5h13V15H3zM3 6.5l1.5-3h10l1.5 3" />,
  done: <><circle cx="9.5" cy="9.5" r="7" /><path d="M6.5 9.8l2.1 2.1 4-4.4" /></>,
  plus: <path d="M9.5 4v11M4 9.5h11" />,
  close: <path d="M5 5l9 9M14 5l-9 9" />,
  swap: <path d="M4 6.5h12M3 12.5h12M13 3.5l3 3-3 3M6 9.5l-3 3 3 3" />,
  up: <path d="M9.5 15V4M5 8.5L9.5 4 14 8.5" />,
  down: <path d="M9.5 4v11M5 10.5L9.5 15l4.5-4.5" />,
  pause: <path d="M7 5v9M12 5v9" />,
};
export const Icon = ({ name }: { name: keyof typeof PATHS }) => (
  <svg className="icon" width="19" height="19" viewBox="0 0 19 19" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{PATHS[name]}</svg>
);
