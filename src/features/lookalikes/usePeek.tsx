import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type JSX,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { useSettings } from '../../app/settings';
import type { CharTable } from '../../engines/chars/chars';
import { firstMeaning } from './drill';
import { PeekTip, type Shown } from './PeekTip';

const LONG_PRESS_MS = 450;
const MOVE_TOLERANCE = 10;

interface Press {
  timer: number;
  x: number;
  y: number;
  fired: boolean;
}

/** Handlers for an element that shows its character's tip when held; give it class `holdable`. */
export interface HoldHandlers {
  onPointerDown: (event: ReactPointerEvent) => void;
  onPointerMove: (event: ReactPointerEvent) => void;
  onPointerUp: () => void;
  onPointerCancel: () => void;
  onContextMenu: (event: ReactMouseEvent) => void;
  onClick: (event: ReactMouseEvent) => void;
}

/**
 * Press and hold a character to see its reading and nearest English, without
 * leaving the page or choosing it; a right click does the same. A tap still
 * does what it did. The tip stays until the next press, a scroll or Escape.
 */
export function usePeek({
  table,
  lang,
  gloss,
  onPeek,
}: {
  table: CharTable | null;
  lang: string;
  /** A better meaning than the character table's first, e.g. the course's. */
  gloss?: ((char: string) => string | null) | undefined;
  onPeek?: ((char: string) => void) | undefined;
}): { hold: (char: string, onClick?: () => void) => HoldHandlers; tip: JSX.Element | null } {
  const track = useSettings((s) => s.track);
  const [shown, setShown] = useState<Shown | null>(null);
  const press = useRef<Press | null>(null);

  // A long press opens the portal from a timer. Bind Escape before the first visible frame.
  useLayoutEffect(() => {
    if (!shown) {
      return;
    }
    const hide = (): void => {
      setShown(null);
    };
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        hide();
      }
    };
    document.addEventListener('pointerdown', hide, true);
    window.addEventListener('scroll', hide, true);
    window.addEventListener('resize', hide);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', hide, true);
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('resize', hide);
      document.removeEventListener('keydown', onKey);
    };
  }, [shown]);

  useEffect(
    () => () => {
      if (press.current) {
        window.clearTimeout(press.current.timer);
      }
    },
    [],
  );

  const show = (char: string, element: Element): void => {
    const info = table?.get(char);
    if (!info) {
      return;
    }
    const rect = element.getBoundingClientRect();
    setShown({
      info: {
        char,
        pinyin: info.pinyin[0] ?? '',
        jyutping: info.jyutping[0] ?? '',
        meaning: gloss?.(char) ?? firstMeaning(info.definition) ?? '',
      },
      anchor: { left: rect.left, top: rect.top, bottom: rect.bottom, width: rect.width },
    });
    onPeek?.(char);
  };

  const stop = (): void => {
    if (press.current) {
      window.clearTimeout(press.current.timer);
    }
  };

  const hold = (char: string, onClick?: () => void): HoldHandlers => ({
    onPointerDown: (event) => {
      stop();
      if (event.button !== 0) {
        return;
      }
      const element = event.currentTarget;
      const state: Press = { timer: 0, x: event.clientX, y: event.clientY, fired: false };
      state.timer = window.setTimeout(() => {
        state.fired = true;
        show(char, element);
      }, LONG_PRESS_MS);
      press.current = state;
    },
    onPointerMove: (event) => {
      const state = press.current;
      if (state && Math.hypot(event.clientX - state.x, event.clientY - state.y) > MOVE_TOLERANCE) {
        window.clearTimeout(state.timer);
      }
    },
    onPointerUp: stop,
    onPointerCancel: stop,
    onContextMenu: (event) => {
      // A phone's long press would open its own menu for the link.
      event.preventDefault();
      stop();
      if (press.current) {
        press.current.fired = true;
      }
      show(char, event.currentTarget);
    },
    onClick: (event) => {
      if (press.current?.fired) {
        // The press showed the tip; it was not a tap.
        event.preventDefault();
        press.current = null;
        return;
      }
      onClick?.();
    },
  });

  return { hold, tip: shown ? <PeekTip shown={shown} lang={lang} track={track} /> : null };
}
