import type { JSX, ReactNode } from 'react';

/** Line icons for the clip player's action rail. */
function RailIcon({ children }: { children: ReactNode }): JSX.Element {
  return (
    <svg
      className="rail-icon"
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

export function PlayIcon(): JSX.Element {
  return (
    <RailIcon>
      <path d="M7 4.5v15l12-7.5z" fill="currentColor" />
    </RailIcon>
  );
}

export function PauseIcon(): JSX.Element {
  return (
    <RailIcon>
      <path d="M8 5v14M16 5v14" strokeWidth="3" />
    </RailIcon>
  );
}

export function LinesIcon(): JSX.Element {
  return (
    <RailIcon>
      <path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />
    </RailIcon>
  );
}

export function SlowIcon(): JSX.Element {
  return (
    <RailIcon>
      <path d="M3 17h14a4 4 0 0 0 4-4v-1M5 17a7 7 0 0 1 14 0" />
      <path d="M8 17l2-5M12 17v-6M16 17l-2-5" />
    </RailIcon>
  );
}

export function LoopIcon(): JSX.Element {
  return (
    <RailIcon>
      <path d="M17 2l3 3-3 3" />
      <path d="M4 11V9a4 4 0 0 1 4-4h12" />
      <path d="M7 22l-3-3 3-3" />
      <path d="M20 13v2a4 4 0 0 1-4 4H4" />
    </RailIcon>
  );
}

export function TranslationIcon(): JSX.Element {
  return (
    <RailIcon>
      <path d="M4 6h16M4 12h10M4 18h7" />
      <path d="M16 16l5 5M21 16l-5 5" />
    </RailIcon>
  );
}

export function PreviousIcon(): JSX.Element {
  return (
    <RailIcon>
      <path d="M15 5l-7 7 7 7" />
    </RailIcon>
  );
}

export function NextIcon(): JSX.Element {
  return (
    <RailIcon>
      <path d="M9 5l7 7-7 7" />
    </RailIcon>
  );
}

export function ReplayIcon(): JSX.Element {
  return (
    <RailIcon>
      <path d="M3 12a9 9 0 1 0 3-6.7" />
      <path d="M3 3v6h6" />
    </RailIcon>
  );
}

export function PlusIcon(): JSX.Element {
  return (
    <RailIcon>
      <path d="M12 5v14M5 12h14" />
    </RailIcon>
  );
}

export function CheckIcon(): JSX.Element {
  return (
    <RailIcon>
      <path d="M5 12.5l4.5 4.5L19 7" />
    </RailIcon>
  );
}
