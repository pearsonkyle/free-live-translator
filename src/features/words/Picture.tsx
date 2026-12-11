import { createElement, type JSX, type ReactNode } from 'react';
import type { PictureShape } from '../../content/store';

/** Turns a picture's shapes (see scripts/build-content.mjs) into SVG elements. */
function render(shape: PictureShape, key: number): ReactNode {
  const tag = shape[0];
  const props: Record<string, unknown> = { key };
  const style: Record<string, string> = {};
  for (const [name, value] of Object.entries(shape[1])) {
    if (name === 'fill' || name === 'stroke') {
      if (value === 'ink') {
        props[name] = 'currentColor';
      } else if (value === 'surface') {
        style[name] = 'var(--c-surface)';
      } else {
        props[name] = value;
      }
    } else {
      props[name.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase())] = value;
    }
  }
  if (Object.keys(style).length > 0) {
    props['style'] = style;
  }
  return createElement(tag, props, shape[2]?.map(render));
}

/** An OpenMoji outline picture, drawn in the theme's ink. */
export function Picture({
  shapes,
  label,
  size = 72,
}: {
  shapes: PictureShape[];
  label: string;
  size?: number;
}): JSX.Element {
  return (
    <svg
      className="picture"
      viewBox="0 0 72 72"
      width={size}
      height={size}
      role="img"
      aria-label={label}
    >
      {shapes.map(render)}
    </svg>
  );
}
