import { useRef, useState, type JSX, type PointerEvent, type ReactNode } from 'react';
import type { Point } from '../../engines/writing/geometry';
import { polylinePoints } from './model';

/** Points closer than this (0–1 units) to the last one are skipped. */
const MIN_STEP = 0.004;

/** One drawn stroke: a round-capped line, or a dot for a tap. */
export function InkStroke({
  stroke,
  className,
}: {
  stroke: readonly Point[];
  className?: string;
}): JSX.Element | null {
  const first = stroke[0];
  if (!first) {
    return null;
  }
  return stroke.length === 1 ? (
    <circle className={`ink-dot ${className ?? ''}`.trim()} cx={first.x} cy={first.y} r={0.018} />
  ) : (
    <polyline className={`ink ${className ?? ''}`.trim()} points={polylinePoints(stroke)} />
  );
}

/** The 米 grid of practice paper, in the 0–1 square. */
export function PadGrid(): JSX.Element {
  return (
    <g className="pad-grid" aria-hidden="true">
      <line x1="0.5" y1="0" x2="0.5" y2="1" />
      <line x1="0" y1="0.5" x2="1" y2="0.5" />
      <line x1="0" y1="0" x2="1" y2="1" />
      <line x1="1" y1="0" x2="0" y2="1" />
    </g>
  );
}

/**
 * A square to write in with a finger, pen or mouse. It owns only the stroke
 * being drawn; finished strokes go to `onStroke`, and the caller draws them
 * (with anything else) as children, in the 0–1 square with y down.
 */
export function DrawSurface({
  label,
  disabled = false,
  onStroke,
  children,
  className = '',
}: {
  label: string;
  disabled?: boolean;
  onStroke: (stroke: Point[]) => void;
  children?: ReactNode;
  className?: string;
}): JSX.Element {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const drawing = useRef<{ pointer: number; points: Point[] } | null>(null);
  const [current, setCurrent] = useState<Point[] | null>(null);

  const toPad = (clientX: number, clientY: number): Point | null => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) {
      return null;
    }
    return {
      x: Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (clientY - rect.top) / rect.height)),
    };
  };

  const finish = (): void => {
    const stroke = drawing.current;
    drawing.current = null;
    setCurrent(null);
    if (stroke && stroke.points.length > 0) {
      onStroke(stroke.points);
    }
  };

  const onPointerDown = (event: PointerEvent<SVGSVGElement>): void => {
    if (disabled || !event.isPrimary || event.button > 0 || drawing.current) {
      return;
    }
    const point = toPad(event.clientX, event.clientY);
    if (!point) {
      return;
    }
    event.preventDefault();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Not every browser (or test DOM) can capture; drawing still works inside the square.
    }
    drawing.current = { pointer: event.pointerId, points: [point] };
    setCurrent([point]);
  };

  const onPointerMove = (event: PointerEvent<SVGSVGElement>): void => {
    const stroke = drawing.current;
    if (!stroke || stroke.pointer !== event.pointerId) {
      return;
    }
    const native = event.nativeEvent;
    const events =
      typeof native.getCoalescedEvents === 'function' ? native.getCoalescedEvents() : [];
    const samples = events.length > 0 ? events : [native];
    let changed = false;
    for (const sample of samples) {
      const point = toPad(sample.clientX, sample.clientY);
      const last = stroke.points[stroke.points.length - 1];
      if (point && (!last || Math.hypot(point.x - last.x, point.y - last.y) >= MIN_STEP)) {
        stroke.points.push(point);
        changed = true;
      }
    }
    if (changed) {
      setCurrent([...stroke.points]);
    }
  };

  const onPointerEnd = (event: PointerEvent<SVGSVGElement>): void => {
    if (drawing.current?.pointer === event.pointerId) {
      finish();
    }
  };

  return (
    <svg
      ref={svgRef}
      className={`draw-surface ${className}`.trim()}
      viewBox="0 0 1 1"
      role="img"
      aria-label={label}
      aria-disabled={disabled || undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onLostPointerCapture={onPointerEnd}
    >
      <PadGrid />
      {children}
      {current && <InkStroke stroke={current} className="live" />}
    </svg>
  );
}
