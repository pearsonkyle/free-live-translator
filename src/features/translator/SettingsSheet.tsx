import { useEffect, useId, useRef, type JSX, type ReactNode } from 'react';
import { useMessages } from '../../i18n/context';
import { CloseIcon } from './icons';

/**
 * Settings, kept off the main screen: a sheet that rises from the bottom on
 * phones and sits in the middle on wide screens. Escape, the close button and
 * a tap outside all close it, and focus returns to whatever opened it.
 */
export function SettingsSheet({
  open,
  onClose,
  children,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
}): JSX.Element | null {
  const t = useMessages();
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      opener?.focus();
    };
  }, [open, onClose]);

  if (!open) {
    return null;
  }
  return (
    <div
      className="sheet-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className="sheet-header">
          <h2 id={titleId}>{t.settings}</h2>
          <button
            ref={closeRef}
            type="button"
            className="icon-button"
            aria-label={t.close}
            onClick={onClose}
          >
            <CloseIcon />
          </button>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  );
}

/** A titled group of settings. */
export function SettingsSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}): JSX.Element {
  const id = useId();
  return (
    <section className="settings-section" aria-labelledby={id}>
      <h3 id={id}>{title}</h3>
      <div className="settings-group">{children}</div>
    </section>
  );
}

/** An on/off setting drawn as a switch, with a line saying what it does. */
export function ToggleSetting({
  label,
  detail,
  note,
  checked,
  disabled = false,
  onChange,
}: {
  label: string;
  detail?: string;
  /** A second line, such as why the switch is unavailable right now. */
  note?: string | undefined;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}): JSX.Element {
  const labelId = useId();
  const detailId = useId();
  return (
    <label className="setting-row">
      <span className="setting-text">
        <span className="setting-label" id={labelId}>
          {label}
        </span>
        {(detail !== undefined || note !== undefined) && (
          <span className="setting-detail" id={detailId}>
            {detail}
            {note !== undefined && <span className="setting-note">{note}</span>}
          </span>
        )}
      </span>
      <input
        type="checkbox"
        role="switch"
        className="switch"
        checked={checked}
        disabled={disabled}
        aria-labelledby={labelId}
        aria-describedby={detail !== undefined || note !== undefined ? detailId : undefined}
        onChange={(event) => {
          onChange(event.target.checked);
        }}
      />
    </label>
  );
}
