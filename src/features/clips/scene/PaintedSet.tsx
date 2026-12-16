import { useId, type JSX } from 'react';
import { HEIGHT, WIDTH } from './geometry';

/** Masks in the 360 × 220 stage crop. Move the view through each opening
 * independently, keeping the painted frames and foreground silhouettes fixed.
 * Each origin is inside its opening so a small zoom hides the source edges. */
const views: Record<string, readonly [string, string][]> = {
  orbit2: [['M49 0H337L360 51V139L323 180Q184 167 57 173L0 112V77Z', '180px 88px']],
  orbit1: [
    [
      'M0 0H360V86L330 99L309 130L277 133L246 120L203 132L80 132L58 113L22 111L0 128Z',
      '180px 64px',
    ],
  ],
  echo0: [
    ['M68 39L106 34V147L81 147L78 120L68 120Z', '87px 84px'],
    ['M114 34L188 24V153L114 149Z', '151px 87px'],
    ['M197 23L302 10V161L197 154Z', '250px 88px'],
    ['M312 9L360 2V164L312 161Z', '336px 85px'],
  ],
  echo3: [['M0 0H360V124L242 110L0 133Z', '180px 52px']],
  river0: [
    ['M161 0H231V42L161 40Z', '196px 20px'],
    ['M161 49L231 51V129L161 126Z', '196px 89px'],
    ['M255 0H319V132L255 130Z', '287px 66px'],
  ],
  orbit0: [
    ['M1 20L35 28V72L1 67Z', '18px 47px'],
    ['M43 30L68 36V83L43 90Z', '55px 58px'],
  ],
};

// Colour, position and radius of the dominant light in each painting.
const lights: Record<string, readonly [string, number, number, number]> = {
  orbit0: ['#ffe592', 45, 50, 114],
  orbit1: ['#ff9e47', 179, 134, 134],
  orbit2: ['#ffc28d', 169, 69, 82],
  orbit3: ['#ffe597', 318, 34, 116],
  echo0: ['#48adff', 266, 86, 89],
  echo1: ['#34d6ff', 161, 42, 93],
  echo2: ['#ff2795', 98, 98, 82],
  echo3: ['#ffbd6a', 99, 67, 86],
  river0: ['#fff7b5', 200, 45, 145],
  river1: ['#fff390', 289, 103, 162],
  river2: ['#ffe699', 184, 18, 133],
  river3: ['#ffaf36', 26, 168, 94],
};

export function PaintedSet({ setting }: { setting: string }): JSX.Element {
  const uid = useId();
  const light = lights[setting];
  const painting = (
    <image
      width={WIDTH}
      height={HEIGHT}
      preserveAspectRatio="xMidYMid slice"
      href={import.meta.env.BASE_URL + 'scenes/set-' + setting + '.webp'}
    />
  );
  return (
    <g className="painted-set" aria-hidden="true">
      {painting}
      {views[setting]?.map(([path, origin], i) => {
        const id = uid + '-view-' + String(i);
        return (
          <g key={path}>
            <clipPath id={id}>
              <path d={path} />
            </clipPath>
            <g clipPath={`url(#${id})`}>
              <g className="distant-view" style={{ transformOrigin: origin }}>
                {painting}
              </g>
            </g>
          </g>
        );
      })}
      {light && (
        <>
          <radialGradient id={uid + '-light'}>
            <stop stopColor={light[0]} />
            <stop offset="1" stopColor={light[0]} stopOpacity="0" />
          </radialGradient>
          <circle
            className="set-light"
            cx={light[1]}
            cy={light[2]}
            r={light[3]}
            fill={`url(#${uid}-light)`}
          />
        </>
      )}
    </g>
  );
}
