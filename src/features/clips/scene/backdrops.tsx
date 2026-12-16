import type { JSX } from 'react';
import type { SceneId } from '../../../content/clips';
import { HEIGHT, WIDTH } from './geometry';
import {
  Bowl,
  Bush,
  Cloud,
  Counter,
  Cup,
  Frame,
  Pendant,
  Plant,
  RoundTable,
  Shelf,
  Sign,
  Tree,
  WallClock,
  Window,
} from './pieces';

/**
 * The places of the scenes, drawn in layers for depth: the room or sky,
 * things on the far wall (softer lines), then the people, then what stands
 * in front of them (stronger lines). Colours come from the theme through
 * the scene-* classes, so every theme and its dark mode read well.
 */

export type SetKind = 'room' | 'outdoor' | 'vehicle';

export interface SceneSet {
  kind: SetKind;
  /** Far things, behind the people. */
  back: () => JSX.Element;
  /** Near things, in front of the people: counters, tables, bushes. */
  front: () => JSX.Element;
}

/* The sets. */

export const SETS: Record<SceneId, SceneSet> = {
  cafe: {
    kind: 'room',
    back: () => (
      <g>
        {[8, 248].map((x) => (
          <g key={x} transform={`translate(${String(x)} 5)`}>
            <rect width="104" height="121" rx="9" fill="#395568" />
            <rect x="4" y="4" width="96" height="111" rx="6" fill="#b9dfed" />
            <path fill="#fff1cb" d="M4 40 Q20 19 32 33 Q46 24 62 40 Z M64 23 Q80 10 99 23Z" />
            <path fill="#86b4c3" d="M4 98 V61 H17 V50 H37 V70 H62 V42 H80 V60 H100 V115 H4Z" />
            <path
              fill="#537d80"
              d="M4 115 V83 Q11 65 24 76 Q30 56 49 77 Q72 60 74 83 Q90 60 100 77 V115Z"
            />
            <path stroke="#395568" strokeWidth="3" d="M52 2 V115 M3 46 H100" />
            <path fill="#fff" opacity=".23" d="M15 4 H36 L4 67 V27 Z M79 4 H88 L32 114 H23Z" />
          </g>
        ))}
        <path fill="#ffdf94" opacity=".19" d="M10 5 H90 L230 166 H140Z" />
        <Pendant x={52} drop={26} />
        <Pendant x={308} drop={26} />
        <g>
          <rect className="scene-far scene-chalk" x={122} y={14} width={116} height={66} rx={6} />
          <text
            className="scene-chalk-text"
            x={180}
            y={40}
            fontSize={18}
            textAnchor="middle"
            lang="zh-Hans"
          >
            咖啡
          </text>
          <path className="scene-chalk-line" d="M138 52 h44 M196 52 h26 M138 64 h36 M196 64 h26" />
        </g>
        <Shelf x={18} y={74} w={80} seed={1} />
        <Shelf x={262} y={74} w={80} seed={4} />
        <Plant x={180} y={150} s={0.8} />
      </g>
    ),
    front: () => (
      <g>
        <Counter y={166} />
        <rect className="scene-near scene-metal" x={146} y={126} width={30} height={40} rx={4} />
        <rect className="scene-near scene-ink" x={150} y={132} width={22} height={9} rx={2} />
        <path className="scene-near-line" d="M161 141 v8" />
        <Cup x={196} y={152} steam />
        <Cup x={222} y={152} />
      </g>
    ),
  },

  office: {
    kind: 'room',
    back: () => (
      <g>
        <g>
          <rect className="scene-far scene-frame" x={18} y={16} width={112} height={78} rx={3} />
          <rect className="scene-glass" x={22} y={20} width={104} height={70} />
          <path
            className="scene-skyline"
            d="M22 90 v-24 h12 v-14 h10 v22 h8 v-30 h14 v34 h10 v-18 h12 v12 h8 v-26 h12 v44 z"
          />
          <path className="scene-far-line" d="M74 20 v70 M22 55 h104" />
        </g>
        <WallClock x={180} y={34} />
        <g>
          <rect className="scene-far scene-paper" x={232} y={18} width={108} height={62} rx={3} />
          <path className="scene-chart-a" d="M244 68 l18 -14 l14 8 l20 -22 l20 10" />
          <path className="scene-far-line" d="M244 30 h30 M244 38 h20" />
        </g>
        <Plant x={180} y={152} s={0.9} />
      </g>
    ),
    front: () => (
      <g>
        <Counter y={172} kind="scene-desk" />
        <rect className="scene-near scene-ink" x={142} y={132} width={52} height={34} rx={3} />
        <rect className="scene-near scene-screen" x={146} y={136} width={44} height={26} rx={1.5} />
        <path className="scene-near scene-metal" d="M136 172 l6 -6 h52 l6 6 z" />
        <rect className="scene-near scene-paper" x={226} y={164} width={30} height={8} rx={1} />
        <Cup x={90} y={158} />
      </g>
    ),
  },

  family: {
    kind: 'room',
    back: () => (
      <g>
        <Window x={26} y={22} w={84} h={64} curtains />
        <Frame x={256} y={26} w={64} h={46} />
        <Pendant x={180} drop={36} />
      </g>
    ),
    front: () => (
      <g>
        <RoundTable />
        <Bowl x={110} y={186} />
        <Bowl x={250} y={186} />
        <ellipse className="scene-near scene-paper" cx={180} cy={190} rx={28} ry={8} />
        <path
          className="scene-near scene-fish"
          d="M160 188 q20 -12 36 0 l8 -6 v12 l-8 -6 q-16 12 -36 0 z"
        />
        <path className="scene-near-line thick" d="M128 196 l18 -10 M132 199 l18 -10" />
      </g>
    ),
  },

  taxi: {
    kind: 'vehicle',
    back: () => (
      <g>
        <rect className="scene-cabin" x={0} y={0} width={WIDTH} height={HEIGHT} />
        <path className="scene-glass" d="M28 10 h304 l-18 92 h-268 z" />
        <path
          className="scene-skyline"
          d="M46 102 v-26 h14 v-12 h12 v20 h10 v-30 h16 v40 h12 v-18 h14 v26 z M232 102 v-22 h14 v-16 h12 v24 h10 v-30 h16 v34 h12 v-12 h14 v22 z"
        />
        <path className="scene-road" d="M150 102 l22 -40 h16 l22 40 z" />
        <path className="scene-road-line" d="M180 66 v8 M180 82 v10" />
        <path className="scene-glare" d="M70 102 l40 -92 h18 l-40 92 z" />
        <rect className="scene-far scene-ink" x={156} y={12} width={48} height={12} rx={4} />
        <rect className="scene-seat" x={30} y={96} width={96} height={100} rx={16} />
        <rect className="scene-seat" x={234} y={96} width={96} height={100} rx={16} />
        <rect className="scene-seat" x={54} y={78} width={48} height={24} rx={10} />
        <rect className="scene-seat" x={258} y={78} width={48} height={24} rx={10} />
      </g>
    ),
    front: () => (
      <g>
        <path className="scene-near scene-dash" d="M0 178 q180 -16 360 0 v42 h-360 z" />
        <circle className="scene-near-line wheel" cx={78} cy={186} r={26} />
        <path className="scene-near-line" d="M78 186 h-24 M78 186 h24 M78 186 v24" />
        <rect className="scene-near scene-screen" x={160} y={182} width={40} height={20} rx={3} />
        <text className="scene-sign small" x={180} y={196} textAnchor="middle">
          ¥ 23
        </text>
      </g>
    ),
  },

  dimsum: {
    kind: 'room',
    back: () => (
      <g>
        <path className="scene-far-line" d="M54 0 v12 M306 0 v12" />
        <ellipse className="scene-far scene-lantern" cx={54} cy={30} rx={16} ry={19} />
        <ellipse className="scene-far scene-lantern" cx={306} cy={30} rx={16} ry={19} />
        <path className="scene-far-line" d="M54 49 v8 M306 49 v8" />
        <circle className="scene-far scene-frame" cx={180} cy={66} r={46} />
        <circle className="scene-glass" cx={180} cy={66} r={40} />
        <path
          className="scene-far-line"
          d="M140 66 h80 M180 26 v80 M152 38 l56 56 M208 38 l-56 56"
        />
        <Shelf x={20} y={110} w={56} seed={2} />
        <Shelf x={284} y={110} w={56} seed={5} />
      </g>
    ),
    front: () => (
      <g>
        <RoundTable />
        <rect className="scene-near scene-basket" x={124} y={170} width={44} height={16} rx={5} />
        <rect className="scene-near scene-basket" x={127} y={156} width={38} height={15} rx={5} />
        <rect className="scene-near scene-basket" x={178} y={172} width={44} height={16} rx={5} />
        <path
          className="scene-near scene-tea"
          d="M236 188 q0 -22 18 -22 q18 0 18 22 z M272 176 l12 -7"
        />
        <circle className="scene-near scene-tea" cx={254} cy={164} r={3} />
      </g>
    ),
  },

  home: {
    kind: 'room',
    back: () => (
      <g>
        <Window x={36} y={18} w={80} h={62} curtains />
        <g>
          <rect className="scene-far scene-wood" x={250} y={22} width={86} height={128} rx={3} />
          <Shelf x={256} y={56} w={74} seed={3} />
          <Shelf x={256} y={92} w={74} seed={6} />
          <Shelf x={256} y={128} w={74} seed={9} />
        </g>
        <path
          className="scene-far scene-sofa"
          d="M24 150 v-36 q0 -10 10 -10 h190 q10 0 10 10 v36 z"
        />
        <rect className="scene-far scene-sofa" x={14} y={124} width={24} height={30} rx={8} />
        <rect className="scene-far scene-sofa" x={222} y={124} width={24} height={30} rx={8} />
        <Frame x={146} y={30} w={56} h={42} />
      </g>
    ),
    front: () => (
      <g>
        <rect className="scene-near scene-wood top" x={96} y={192} width={168} height={10} rx={3} />
        <path className="scene-near-line thick" d="M110 202 v18 M250 202 v18" />
        <Cup x={130} y={178} steam />
        <rect className="scene-near scene-item t4" x={200} y={184} width={34} height={8} rx={1} />
      </g>
    ),
  },

  street: {
    kind: 'outdoor',
    back: () => (
      <g>
        <circle className="scene-sun" cx={204} cy={22} r={12} />
        <Cloud x={70} y={30} />
        <Cloud x={220} y={22} s={0.8} />
        <path
          className="scene-far-city"
          d="M0 150 v-60 h30 v-20 h26 v40 h20 v-56 h34 v66 h22 v-30 h30 v30 h24 v-74 h36 v74 h22 v-44 h30 v26 h26 v-40 h40 v88 z"
        />
        <g>
          <rect className="scene-mid scene-building" x={8} y={48} width={112} height={102} />
          <Sign x={22} y={54} w={84} h={22} text="书店" kind="scene-awning" size={14} />
          <rect className="scene-glass" x={22} y={104} width={84} height={46} />
          <rect className="scene-mid scene-building" x={240} y={44} width={112} height={106} />
          <Sign x={254} y={50} w={84} h={22} text="银行" kind="scene-awning blue" size={14} />
          <rect className="scene-glass" x={254} y={96} width={36} height={54} />
          <rect className="scene-glass" x={302} y={96} width={36} height={30} />
        </g>
        <path className="scene-mid-line thick" d="M180 150 v-96 q0 -8 10 -8 h10" />
        <rect className="scene-mid scene-lampshade" x={196} y={42} width={18} height={8} rx={3} />
        <path className="scene-kerb" d="M0 152 h360" />
        <path
          className="scene-pave-line"
          d="M0 170 h360 M0 192 h360 M60 152 l-20 68 M150 152 l-6 68 M230 152 l8 68 M310 152 l22 68"
        />
      </g>
    ),
    front: () => (
      <g>
        <Bush x={22} y={220} s={0.9} />
        <Bush x={344} y={220} s={0.8} />
      </g>
    ),
  },

  metro: {
    kind: 'room',
    back: () => (
      <g>
        <path
          className="scene-tile-line"
          d="M0 24 h360 M0 48 h360 M0 72 h360 M0 96 h360 M0 120 h360 M30 0 v150 M90 0 v150 M150 0 v150 M210 0 v150 M270 0 v150 M330 0 v150"
        />
        <rect className="scene-far scene-paper" x={20} y={20} width={320} height={26} rx={4} />
        <path className="scene-route" d="M40 33 h280" />
        {[40, 96, 152, 208, 264, 320].map((x, i) => (
          <circle
            key={x}
            className={i === 2 ? 'scene-far scene-stop here' : 'scene-far scene-stop'}
            cx={x}
            cy={33}
            r={i === 2 ? 6 : 4.5}
          />
        ))}
        <Sign x={140} y={58} w={80} h={28} text="地铁" kind="scene-board blue" size={16} />
        <WallClock x={290} y={74} r={12} />
        <rect className="scene-far scene-metal" x={0} y={136} width={WIDTH} height={14} />
      </g>
    ),
    front: () => (
      <g>
        <rect className="scene-near scene-safety" x={0} y={204} width={WIDTH} height={8} />
        <rect className="scene-near scene-metal" x={-6} y={60} width={22} height={160} rx={3} />
        <rect className="scene-near scene-metal" x={344} y={60} width={22} height={160} rx={3} />
      </g>
    ),
  },

  classroom: {
    kind: 'room',
    back: () => (
      <g>
        <rect className="scene-far scene-wood" x={86} y={14} width={188} height={76} rx={4} />
        <rect className="scene-blackboard" x={92} y={20} width={176} height={64} rx={2} />
        <text
          className="scene-chalk-text"
          x={150}
          y={58}
          fontSize={22}
          textAnchor="middle"
          lang="zh-Hans"
        >
          中文
        </text>
        <text className="scene-chalk-text small" x={226} y={50} textAnchor="middle">
          nǐ hǎo
        </text>
        <path className="scene-chalk-line" d="M200 62 h52 M200 70 h40" />
        <rect className="scene-far scene-wood" x={96} y={88} width={168} height={5} rx={1.5} />
        <WallClock x={42} y={36} />
        <Window x={300} y={22} w={44} h={70} />
      </g>
    ),
    front: () => (
      <g>
        <Counter y={180} from={16} to={156} kind="scene-desk" />
        <Counter y={180} from={204} to={344} kind="scene-desk" />
        <rect className="scene-near scene-item t1" x={60} y={172} width={30} height={8} rx={1} />
        <rect className="scene-near scene-item t4" x={250} y={172} width={30} height={8} rx={1} />
      </g>
    ),
  },

  shop: {
    kind: 'room',
    back: () => (
      <g>
        <Sign x={140} y={10} w={80} h={26} text="商店" kind="scene-awning" size={15} />
        <rect className="scene-far scene-wood" x={14} y={40} width={332} height={110} rx={3} />
        <Shelf x={20} y={72} w={320} seed={0} />
        <Shelf x={20} y={108} w={320} seed={5} />
        <Shelf x={20} y={144} w={320} seed={11} />
      </g>
    ),
    front: () => (
      <g>
        <Counter y={170} from={190} to={366} />
        <rect className="scene-near scene-metal" x={286} y={140} width={40} height={30} rx={4} />
        <rect className="scene-near scene-screen" x={292} y={145} width={28} height={12} rx={2} />
        <path className="scene-near scene-basket" d="M20 186 h70 l-8 34 h-54 z" />
        <path className="scene-near-line" d="M30 186 q25 -26 50 0" />
      </g>
    ),
  },

  clinic: {
    kind: 'room',
    back: () => (
      <g>
        <circle className="scene-far scene-paper" cx={180} cy={40} r={22} />
        <path className="scene-cross" d="M174 26 h12 v8 h8 v12 h-8 v8 h-12 v-8 h-8 v-12 h8 z" />
        <g>
          <rect className="scene-far scene-paper" x={24} y={18} width={46} height={70} rx={2} />
          <path
            className="scene-far-ink"
            d="M36 28 h22 v6 h-22 z M38 42 h18 v4 h-18 z M40 54 h14 v3 h-14 z M42 64 h10 v2 h-10 z M43 72 h8 v2 h-8 z"
          />
        </g>
        <g>
          <rect className="scene-far scene-paper" x={262} y={30} width={76} height={120} rx={3} />
          <path className="scene-far-line" d="M300 30 v120 M262 90 h76" />
          <rect className="scene-far scene-item t1" x={270} y={62} width={8} height={20} rx={2} />
          <rect className="scene-far scene-item t4" x={282} y={66} width={8} height={16} rx={2} />
          <rect className="scene-far scene-item t3" x={312} y={60} width={10} height={22} rx={2} />
        </g>
        <path className="scene-far-line" d="M90 10 h150" />
      </g>
    ),
    front: () => (
      <g>
        <Counter y={176} from={120} to={366} kind="scene-desk" />
        <rect className="scene-near scene-paper" x={160} y={168} width={34} height={8} rx={1} />
        <rect
          className="scene-near scene-paper"
          x={168}
          y={164}
          width={30}
          height={5}
          rx={1}
          transform="rotate(-6 183 166)"
        />
        <path className="scene-near-line thick red" d="M226 174 q-4 -16 10 -18 q14 2 10 18" />
      </g>
    ),
  },

  park: {
    kind: 'outdoor',
    back: () => (
      <g>
        <circle className="scene-sun" cx={58} cy={34} r={16} />
        {/* Half hidden, so the park suits a grey day as well as a fine one. */}
        <Cloud x={76} y={46} s={0.95} />
        <Cloud x={160} y={30} />
        <Cloud x={290} y={44} s={0.7} />
        <path
          className="scene-hill far"
          d="M0 120 q60 -40 130 -10 q60 -34 130 -6 q60 -26 100 4 v42 h-360 z"
        />
        <path className="scene-hill" d="M0 150 v-20 q90 -26 180 -4 q90 -22 180 0 v24 z" />
        <Tree x={300} y={150} s={0.55} far />
        <Tree x={92} y={146} s={0.45} far />
        <path className="scene-path" d="M150 150 h60 l90 70 h-240 z" />
      </g>
    ),
    front: () => (
      <g>
        <Tree x={-2} y={222} s={0.95} />
        <Bush x={350} y={222} s={0.9} />
        <path
          className="scene-flower"
          d="M96 214 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0 M268 210 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0"
        />
      </g>
    ),
  },

  restaurant: {
    kind: 'room',
    back: () => (
      <g>
        <path className="scene-far-line" d="M96 10 h168" />
        {['面', '饭', '饺', '茶'].map((char, i) => (
          <g key={char}>
            <rect
              className="scene-far scene-menu-card"
              x={104 + i * 40}
              y={14}
              width={30}
              height={54}
              rx={2}
            />
            <text
              className="scene-sign light"
              x={119 + i * 40}
              y={48}
              fontSize={17}
              textAnchor="middle"
              lang="zh-Hans"
            >
              {char}
            </text>
          </g>
        ))}
        <Pendant x={40} drop={20} />
        <Pendant x={320} drop={20} />
        <path className="scene-far-line" d="M8 58 h68" />
        <rect className="scene-far scene-noren" x={12} y={60} width={18} height={36} rx={1.5} />
        <rect className="scene-far scene-noren" x={33} y={60} width={18} height={36} rx={1.5} />
        <rect className="scene-far scene-noren" x={54} y={60} width={18} height={36} rx={1.5} />
        <Window x={284} y={62} w={60} h={50} />
      </g>
    ),
    front: () => (
      <g>
        <Counter y={176} />
        <Bowl x={120} y={172} fill="scene-bowl-red" />
        <Bowl x={240} y={172} fill="scene-bowl-red" />
        <path className="scene-near-line thick" d="M138 170 l14 -20 M142 172 l14 -20" />
        <path
          className="scene-near scene-tea"
          d="M168 176 q0 -18 14 -18 q14 0 14 18 z M196 166 l10 -6"
        />
      </g>
    ),
  },
};
