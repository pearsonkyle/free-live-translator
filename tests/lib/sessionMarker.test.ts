import { beforeEach, describe, expect, it } from 'vitest';
import { safeLocalStorage, SessionMarker } from '../../src/lib/sessionMarker';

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

describe('SessionMarker with unusable storage', () => {
  function throwingStorage(): Storage {
    const fail = (): never => {
      throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
    };
    return {
      length: 0,
      clear: fail,
      getItem: fail,
      key: fail,
      removeItem: fail,
      setItem: fail,
    };
  }

  it('never throws when storage refuses reads and writes', () => {
    const marker = new SessionMarker(throwingStorage());
    expect(() => {
      marker.begin(0);
      marker.beat(1000);
      marker.end();
    }).not.toThrow();
    expect(marker.takeCrash()).toBeNull();
  });

  it('works without any storage at all', () => {
    const marker = new SessionMarker(null);
    marker.begin(0);
    expect(marker.takeCrash()).toBeNull();
  });
});

describe('safeLocalStorage', () => {
  it('returns localStorage when it is available', () => {
    expect(safeLocalStorage()).toBe(localStorage);
  });
});
