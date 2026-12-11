import { describe, expect, it } from 'vitest';
// @ts-expect-error The build script is plain JavaScript without types.
import { parseCsv, svgShapes } from '../../scripts/build-content.mjs';

type Shape = [string, Record<string, string>, Shape[]?];

describe('content build', () => {
  it('turns OpenMoji outlines into theme-coloured shapes, keeping every coordinate', () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 72">
      <g id="color"><rect x="16" y="26" width="40" height="34" fill="#FFFFFF"/></g>
      <g id="line">
        <line x1="36" x2="36" y1="29.02" y2="31.87" fill="none" stroke="#000000" stroke-width="2"/>
        <circle cx="36" cy="35" r="5" fill="#000" onclick="alert(1)"/>
        <script>alert(1)</script>
      </g>
    </svg>`;
    const shapes = (svgShapes as (svg: string) => Shape[])(svg);
    expect(shapes).toEqual([
      ['g', {}, [['rect', { x: '16', y: '26', width: '40', height: '34', fill: 'surface' }]]],
      [
        'g',
        {},
        [
          [
            'line',
            {
              x1: '36',
              x2: '36',
              y1: '29.02',
              y2: '31.87',
              fill: 'none',
              stroke: 'ink',
              'stroke-width': '2',
            },
          ],
          ['circle', { cx: '36', cy: '35', r: '5', fill: 'ink' }],
        ],
      ],
    ]);
  });

  it('reads CSV rows by header, with quoted commas and quotes', () => {
    const parse = parseCsv as (text: string) => Record<string, string>[];
    expect(parse('a,"b, c",d\n1,"say ""hi""",3\n')).toEqual([
      { a: '1', 'b, c': 'say "hi"', d: '3' },
    ]);
  });
});
