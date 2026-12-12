import { useLiveQuery } from 'dexie-react-hooks';
import type { JSX } from 'react';
import { Link } from 'react-router';
import { db } from '../../data/db';
import { TONE_PREFIX, toneConfusion, type ToneConfusion as Grid } from '../../data/tones';
import { useSpeakMessages } from './messages';
import './speak.css';

/** Shading step for a cell: its share of the row, in four steps. */
function level(count: number, rowTotal: number): number {
  if (count === 0 || rowTotal === 0) {
    return 0;
  }
  const share = count / rowTotal;
  return share > 0.6 ? 3 : share > 0.3 ? 2 : 1;
}

function ConfusionTable({ grid, caption }: { grid: Grid; caption: string }): JSX.Element {
  const t = useSpeakMessages().confusion;
  return (
    <div className="confusion-scroll">
      <table className="confusion">
        <caption className="mono-label">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">
              <span className="visually-hidden">{t.said}</span>
            </th>
            {grid.tones.map((tone) => (
              <th key={tone} scope="col" className={`t${String(tone)}`}>
                {tone}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {grid.tones.map((said, i) => {
            const row = grid.counts[i] ?? [];
            const rowTotal = row.reduce((sum, count) => sum + count, 0);
            return (
              <tr key={said}>
                <th scope="row" className={`t${String(said)}`}>
                  {said}
                </th>
                {grid.tones.map((heard, j) => {
                  const count = row[j] ?? 0;
                  const step = level(count, rowTotal);
                  return (
                    <td
                      key={heard}
                      className={`${i === j ? 'right' : ''}${step > 0 ? ` l${String(step)}` : ''}`.trim()}
                      title={t.cell(count, said, heard)}
                    >
                      <span aria-hidden="true">{count === 0 ? '·' : count}</span>
                      <span className="visually-hidden">{t.cell(count, said, heard)}</span>
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Which tones the learner mixes up, from their tone practice. */
export function ToneConfusion({
  showMandarin,
  showCantonese,
}: {
  showMandarin: boolean;
  showCantonese: boolean;
}): JSX.Element | null {
  const t = useSpeakMessages();
  const rows = useLiveQuery(() => db().meta.where('key').startsWith(TONE_PREFIX).toArray());
  if (rows === undefined) {
    return null;
  }
  const grids: { grid: Grid; caption: string }[] = [];
  if (showMandarin) {
    grids.push({ grid: toneConfusion(rows, 'zh-Hans'), caption: t.tones.mandarin });
  }
  if (showCantonese) {
    grids.push({ grid: toneConfusion(rows, 'zh-HK'), caption: t.tones.cantonese });
  }
  const filled = grids.filter(({ grid }) => grid.total > 0);
  return (
    <div className="stack tight">
      <span className="mono-label">{t.confusion.title}</span>
      {filled.length === 0 ? (
        <span className="muted small">
          <Link className="tap-link" to="/tones">
            {t.confusion.empty}
          </Link>
        </span>
      ) : (
        <>
          <span className="muted small">
            {t.confusion.detail} {t.confusion.said} ↓ · {t.confusion.heardAs} →
          </span>
          {filled.map(({ grid, caption }) => (
            <div key={caption} className="stack tight">
              <ConfusionTable grid={grid} caption={caption} />
              <span className="small">{t.confusion.summary(grid.right, grid.total)}</span>
            </div>
          ))}
        </>
      )}
    </div>
  );
}
