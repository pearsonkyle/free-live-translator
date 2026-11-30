import { beforeEach, describe, expect, it } from 'vitest';
import { SessionMarker } from '../../src/lib/sessionMarker';

describe('SessionMarker', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('reports nothing when the last session ended cleanly', () => {
    const marker = new SessionMarker(localStorage);
    marker.begin(1000);
    marker.beat(61000);
    marker.end();
    expect(new SessionMarker(localStorage).takeCrash()).toBeNull();
  });

  it('reports how long a session ran before it was killed', () => {
    const marker = new SessionMarker(localStorage);
    marker.begin(1000);
    marker.beat(301000);
    const crash = new SessionMarker(localStorage).takeCrash();
    expect(crash).toEqual({ ranForSec: 300 });
  });

  it('only reports a crash once', () => {
    const marker = new SessionMarker(localStorage);
    marker.begin(0);
    expect(marker.takeCrash()).not.toBeNull();
    expect(marker.takeCrash()).toBeNull();
  });

  it('ignores corrupted stored values', () => {
    localStorage.setItem('spike.session', '{"startedAt":"<script>"}');
    expect(new SessionMarker(localStorage).takeCrash()).toBeNull();
    localStorage.setItem('spike.session', 'not json');
    expect(new SessionMarker(localStorage).takeCrash()).toBeNull();
  });
});
