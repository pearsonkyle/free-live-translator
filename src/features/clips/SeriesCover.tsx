import type { JSX } from 'react';
import type { SERIES } from './clipData';
import './series.css';

export function SeriesCover({
  series,
  episode,
}: {
  series: (typeof SERIES)[number];
  episode?: string;
}): JSX.Element {
  return (
    <>
      <img src={import.meta.env.BASE_URL + 'scenes/poster-' + series.id + '.webp'} alt="" />
      {episode && <span className="series-badge">▶ {episode}</span>}
      <span className="series-name">
        {series.name}
        <small lang="zh-Hans">{series.zh}</small>
      </span>
    </>
  );
}
