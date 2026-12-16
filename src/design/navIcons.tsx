import type { JSX, ReactNode } from 'react';

/** Line icons for the tab bar and nav rail. */
function NavIcon({ children }: { children: ReactNode }): JSX.Element {
  return (
    <svg
      className="nav-icon"
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

export function TranslateIcon(): JSX.Element {
  return (
    <NavIcon>
      <path d="M3 5h9M7.5 3v2M5 5c.6 3 2.6 5.6 6 7M10 5c-.7 3.3-2.8 6.1-6.5 8" />
      <path d="M12.5 21l4.25-10 4.25 10M14.2 17h5.1" />
    </NavIcon>
  );
}

export function LearnIcon(): JSX.Element {
  return (
    <NavIcon>
      <path d="M3 5.5C5.5 4.2 8.5 4.2 12 6c3.5-1.8 6.5-1.8 9-.5V19c-2.5-1.3-5.5-1.3-9 .5-3.5-1.8-6.5-1.8-9-.5z" />
      <path d="M12 6v13.5" />
    </NavIcon>
  );
}

export function ExploreIcon(): JSX.Element {
  return (
    <NavIcon>
      {[3, 14].flatMap((x) =>
        [3, 14].map((y) => <rect key={x * 100 + y} x={x} y={y} width="7" height="7" rx="2" />),
      )}
    </NavIcon>
  );
}

export function ReviewIcon(): JSX.Element {
  return (
    <NavIcon>
      <rect x="3" y="7" width="13" height="13" rx="2.5" />
      <path d="M8 4h10.5A2.5 2.5 0 0 1 21 6.5V17" />
      <path d="M7 13.5l2 2 3.5-4" />
    </NavIcon>
  );
}

export function MeIcon(): JSX.Element {
  return (
    <NavIcon>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c.8-4 4-6 8-6s7.2 2 8 6" />
    </NavIcon>
  );
}

export function ChevronIcon(): JSX.Element {
  return (
    <NavIcon>
      <path d="M9 6l6 6-6 6" />
    </NavIcon>
  );
}

export function FeedIcon(): JSX.Element {
  return (
    <NavIcon>
      <rect x="3" y="5" width="18" height="15" rx="3" />
      <path d="m9 2 3 3 3-3M10 9l5 3.5-5 3.5z" />
    </NavIcon>
  );
}
