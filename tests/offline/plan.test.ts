import { describe, expect, it } from 'vitest';
import { syncBlocker, syncItems, syncShare, type BlockerInput } from '../../src/offline/plan';

const ok: BlockerInput = {
  online: true,
  connection: { type: 'wifi', effectiveType: '4g' },
  free: 10e9,
  need: 650e6,
  allowMobileData: false,
  allowLowStorage: false,
};

describe('syncItems', () => {
  it('saves learning content first and the Cantonese voice only for Cantonese', () => {
    expect(syncItems('mandarin')).toEqual(['packs', 'speech', 'voice-zh', 'translation']);
    expect(syncItems('cantonese')).toContain('voice-yue');
    expect(syncItems('both').at(-1)).toBe('voice-yue');
  });
});

describe('syncBlocker', () => {
  it('goes ahead on Wi-Fi with room to spare, and where the browser says nothing', () => {
    expect(syncBlocker(ok)).toBeNull();
    expect(syncBlocker({ ...ok, connection: null, free: null })).toBeNull();
  });

  it('waits for a connection', () => {
    expect(syncBlocker({ ...ok, online: false })).toBe('offline');
    expect(syncBlocker({ ...ok, online: false, allowMobileData: true })).toBe('offline');
  });

  it('asks before using mobile data, a slow link or data saver', () => {
    expect(syncBlocker({ ...ok, connection: { type: 'cellular' } })).toBe('mobile-data');
    expect(syncBlocker({ ...ok, connection: { effectiveType: '3g' } })).toBe('mobile-data');
    expect(syncBlocker({ ...ok, connection: { saveData: true, type: 'wifi' } })).toBe('save-data');
    expect(syncBlocker({ ...ok, connection: { type: 'cellular' }, allowMobileData: true })).toBe(
      null,
    );
  });

  it('asks when space is short, with a 20 % margin', () => {
    expect(syncBlocker({ ...ok, free: 700e6 })).toBe('storage');
    expect(syncBlocker({ ...ok, free: 800e6 })).toBeNull();
    expect(syncBlocker({ ...ok, free: 700e6, allowLowStorage: true })).toBeNull();
  });
});

describe('syncShare', () => {
  it('weighs items by size, and an empty list counts as done', () => {
    expect(
      syncShare([
        { total: 100, stored: 100 },
        { total: 300, stored: 0 },
      ]),
    ).toBe(0.25);
    expect(syncShare([])).toBe(1);
  });
});
