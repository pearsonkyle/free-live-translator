import { useEffect, useId, useRef, type JSX, type ReactNode } from 'react';
import { CloseIcon } from '../translator/icons';

/**
 * A modal panel: it rises from the bottom on phones and sits at the right on
 * wide screens. Escape, the close button and a tap outside close it; focus
 * stays inside while it is open and returns to the opener afterwards. Sheets
 * stack, and Escape closes only the top one.
 */

const open: symbol[] = [];

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

export function Sheet({
  title,
  titleLang,
  closeLabel,
  onClose,
  className = '',
  children,
}: {
  title: ReactNode;
  titleLang?: string | undefined;
  closeLabel: string;
  onClose: () => void;
  className?: string;
  children: ReactNode;
}): JSX.Element {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const me = Symbol('sheet');
    open.push(me);
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event: KeyboardEvent): void => {
      if (open[open.length - 1] !== me) {
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key === 'Tab' && panelRef.current) {
        const items = [...panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
        const first = items[0];
        const last = items[items.length - 1];
        if (!first || !last) {
          return;
        }
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      open.splice(open.indexOf(me), 1);
      if (open.length === 0) {
        document.body.style.overflow = previousOverflow;
      }
      if (opener?.isConnected) {
        opener.focus();
      }
    };
  }, []);

  return (
    <div
      className="wsheet-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={panelRef}
        className={`wsheet ${className}`.trim()}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="wsheet-head">
          <h2 id={titleId} lang={titleLang}>
            {title}
          </h2>
          <button
            ref={closeRef}
            type="button"
            className="icon-btn"
            aria-label={closeLabel}
            onClick={onClose}
          >
            <CloseIcon />
          </button>
        </div>
        <div className="wsheet-content">{children}</div>
      </div>
    </div>
  );
}
