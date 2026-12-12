import type { JSX } from 'react';
import { Link } from 'react-router';
import { ChevronIcon } from '../../design/navIcons';

/** A row in a link list: a title, a line of detail and a chevron. */
export function SettingLink({
  to,
  title,
  detail,
}: {
  to: string;
  title: string;
  detail: string;
}): JSX.Element {
  return (
    <li>
      <Link className="link-row" to={to}>
        <span className="stack tight">
          <span className="field-label">{title}</span>
          <span className="muted small">{detail}</span>
        </span>
        <ChevronIcon />
      </Link>
    </li>
  );
}
