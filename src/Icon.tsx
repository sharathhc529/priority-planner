const PATHS = {
  now: <><circle cx="9.5" cy="9.5" r="7" /><path d="M9.5 5.5v4l2.5 2" /></>,
  priority: <path d="M4 5h11M4 9.5h11M4 14h7" />,
  tags: <path d="M3.5 9.8V3.5h6.3l6 6-6.3 6.3zM6.8 6.8h.01" />,
  stored: <path d="M3 6.5h13V15H3zM3 6.5l1.5-3h10l1.5 3" />,
  done: <><circle cx="9.5" cy="9.5" r="7" /><path d="M6.5 9.8l2.1 2.1 4-4.4" /></>,
  grip: <path d="M7 5h.01M12 5h.01M7 9.5h.01M12 9.5h.01M7 14h.01M12 14h.01" strokeWidth="2.4" />,
  remind: <><path d="M4.5 13.5V8.8a5 5 0 0110 0v4.7l1.2 1H3.3zM8 16.8h3" /></>,
  more: <path d="M4 9.5h.01M9.5 9.5h.01M15 9.5h.01" strokeWidth="2.6" />,
  back: <path d="M12 4.5l-5 5 5 5" />,
  gear: <path d="M3 6.5h7M14 6.5h2.5M3 13h2.5M9.5 13h7M12 4.5a2 2 0 100 4 2 2 0 000-4zM7.5 11a2 2 0 100 4 2 2 0 000-4z" />,
  chart: <path d="M3 3h13v13H3zM9.5 3v13M3 9.5h13" />,
  news: <path d="M3 4h10.5v11H4.5A1.5 1.5 0 013 13.5zM13.5 7.5H16v6a1.5 1.5 0 01-1.5 1.5h-1M5.5 7h5.5M5.5 9.8h5.5M5.5 12.5h3" />,
  plus: <path d="M9.5 4v11M4 9.5h11" />,
  close: <path d="M5 5l9 9M14 5l-9 9" />,
  swap: <path d="M4 6.5h12M3 12.5h12M13 3.5l3 3-3 3M6 9.5l-3 3 3 3" />,
  up: <path d="M9.5 15V4M5 8.5L9.5 4 14 8.5" />,
  down: <path d="M9.5 4v11M5 10.5L9.5 15l4.5-4.5" />,
  play: <path d="M6 4l8.5 5.5L6 15z" fill="currentColor" />,
  next: <path d="M7 4.5l5 5-5 5" />,
  pause: <path d="M7 5v9M12 5v9" />,
};
export const Icon = ({ name }: { name: keyof typeof PATHS }) => (
  <svg className="icon" width="19" height="19" viewBox="0 0 19 19" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{PATHS[name]}</svg>
);
