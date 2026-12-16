import type { JSX } from 'react';
import type { Story } from '../../content/course';

export function StoryCover({ story, width }: { story: Story; width: number }): JSX.Element {
  return (
    <img
      src={import.meta.env.BASE_URL + 'scenes/story-' + story.id + '.webp'}
      alt=""
      width={width}
      height={Math.round((width * 238) / 384)}
      loading="lazy"
      style={{ borderRadius: 'var(--radius-s)', maxWidth: '100%', height: 'auto' }}
    />
  );
}
