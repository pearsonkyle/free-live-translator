import type { JSX } from 'react';
import type { BadgeIcon as Icon } from '../../content/achievements';

/** Line pictures for badges, on a 24-unit grid, drawn in the current text colour. */
const ICONS: Record<Icon, JSX.Element> = {
  sprout: (
    <>
      <path d="M12 21v-8" />
      <path d="M12 13c0-4-3-6.5-7-6.5 0 4 3 6.5 7 6.5Z" />
      <path d="M12 10.5c0-3 2.5-5.5 6.5-5.5 0 3.5-2.5 5.5-6.5 5.5Z" />
    </>
  ),
  book: (
    <>
      <path d="M3 5.5c3-1 6-1 9 1 3-2 6-2 9-1v13c-3-1-6-1-9 1-3-2-6-2-9-1Z" />
      <path d="M12 6.5v13" />
    </>
  ),
  mountain: (
    <>
      <path d="M2.5 20 9.5 7l4 7 2.5-3.5L21.5 20Z" />
      <path d="m7.6 10.6 1.9 1.4 1.6-1.6" />
    </>
  ),
  cap: (
    <>
      <path d="m2 9.5 10-5 10 5-10 5Z" />
      <path d="M6 11.5V16c3.5 2.2 8.5 2.2 12 0v-4.5" />
      <path d="M21 10v6" />
    </>
  ),
  lantern: (
    <>
      <path d="M12 2v2.5M9 4.5h6M12 18.5V22" />
      <rect x="5.5" y="4.5" width="13" height="14" rx="6.5" />
      <path d="M9.5 5c-1.2 4-1.2 9 0 13M14.5 5c1.2 4 1.2 9 0 13" />
    </>
  ),
  leaf: (
    <>
      <path d="M5 19C5 11 10 5 20 4.5 19.5 14.5 14 20 5 19Z" />
      <path d="M5 19 13.5 10.5" />
    </>
  ),
  tree: (
    <>
      <circle cx="12" cy="9" r="6" />
      <path d="M12 15v6.5M8.5 21.5h7M12 12l2.5-2" />
    </>
  ),
  forest: (
    <>
      <path d="M8 3 3 13h10Z" />
      <path d="M8 13v8" />
      <path d="m16 6-5 9h10Z" />
      <path d="M16 15v6M3 21h18" />
    </>
  ),
  hanzi: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M12 3v18M3 12h18" strokeDasharray="1.5 2" strokeWidth="1" />
      <path d="M12.5 6.5c-.2 5-2.2 9-5.5 11M12 11c1.6 2.8 3.5 5 5.5 6.5" />
    </>
  ),
  ear: (
    <>
      <path d="M6.5 9a5.5 5.5 0 0 1 11 0c0 3.2-2.2 4.4-3.2 6.5-.8 1.8-1.2 4.5-3.8 4.5-1.7 0-2.8-1-3-2.3" />
      <path d="M9.5 9.5a2.5 2.5 0 0 1 5 0c0 1.2-1 1.8-1.7 2.5" />
    </>
  ),
  brush: (
    <>
      <path d="m19.5 3-9 9.5" />
      <path d="M10.5 12.5c-2.4-.4-4.6 1-5 3.6-.2 1.6-1 2.6-2.5 3.4 3.4 1 7.6.4 8.6-2.6.6-1.8.3-3.4-1.1-4.4Z" />
    </>
  ),
  cards: (
    <>
      <rect x="3" y="7" width="13" height="14" rx="2" />
      <path d="M8 3h11a2 2 0 0 1 2 2v11" />
      <path d="M6.5 12h6M6.5 15.5h4" />
    </>
  ),
  chat: (
    <>
      <path d="M4 4.5h16v11H10l-6 4.5Z" />
      <path d="M8 8.5h8M8 11.5h5" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4M7.5 14h2M11 14h2M14.5 14h2M7.5 17.5h2M11 17.5h2" />
    </>
  ),
  moon: <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5Z" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4.5" />
      <path d="M12 2v2.5M12 19.5V22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M2 12h2.5M19.5 12H22M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" />
    </>
  ),
};

/**
 * A badge: the picture in a disc, with a ring that fills as the learner gets
 * closer. Earned badges are filled in; the rest are outlined.
 */
export function Badge({
  icon,
  earned,
  share,
  size = 56,
}: {
  icon: Icon;
  earned: boolean;
  /** How far along, 0–1, for the ring of a badge not yet earned. */
  share: number;
  size?: number;
}): JSX.Element {
  const radius = 29;
  const circumference = 2 * Math.PI * radius;
  const filled = earned ? 1 : Math.max(0, Math.min(1, share));
  return (
    <svg
      className={`badge${earned ? ' earned' : ''}`}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden="true"
      focusable="false"
    >
      <circle className="badge-track" cx="32" cy="32" r={radius} />
      {filled > 0 && (
        <circle
          className="badge-ring"
          cx="32"
          cy="32"
          r={radius}
          strokeDasharray={`${String(filled * circumference)} ${String(circumference)}`}
          transform="rotate(-90 32 32)"
        />
      )}
      <circle className="badge-disc" cx="32" cy="32" r="24" />
      <g
        className="badge-icon"
        transform="translate(18 18) scale(1.1667)"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {ICONS[icon]}
      </g>
    </svg>
  );
}
