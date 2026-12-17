import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Mo } from '../../../src/features/talk/Mo';
import { jawTrack } from '../../../src/features/talk/useMo';
import { useSettings } from '../../../src/app/settings';

describe('Mo live portrait', () => {
  it('uses playback time and preserves quiet intervals inside speech', () => {
    const samples = new Float32Array(450);
    samples.fill(0.3, 50, 150);
    samples.fill(-0.2, 300, 400);
    const track = jawTrack({ kind: 'audio', samples, sampleRate: 1000, startedAt: 71 }, '');
    expect(track.start).toBe(71);
    expect(track.frames).toHaveLength(9);
    expect(track.frames[1]).toBe('open');
    expect(track.frames[4]).toBe('closed');
    expect(track.frames[6]).toBe('open');
  });
  it('stops on interruption and respects reduced motion', () => {
    const motion = useSettings.getState().motion;
    try {
      useSettings.setState({ motion: 'full' });
      const track = jawTrack({ kind: 'system', rate: 1, startedAt: performance.now() }, '你好。');
      const view = render(<Mo track={track} />);
      const mouth = () => view.container.querySelector('[data-mouth]')?.getAttribute('data-mouth');
      expect(mouth()).not.toBe('closed');
      view.rerender(<Mo track={null} />);
      expect(mouth()).toBe('closed');
      view.unmount();
      useSettings.setState({ motion: 'reduce' });
      const still = render(<Mo track={track} listening />);
      expect(still.container.querySelector('[data-mouth]')?.getAttribute('data-mouth')).toBe(
        'closed',
      );
      still.unmount();
    } finally {
      useSettings.setState({ motion });
    }
  });
});
