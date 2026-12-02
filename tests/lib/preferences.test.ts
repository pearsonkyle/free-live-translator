import { describe, expect, it } from 'vitest';
import { readChineseOnly, saveChineseOnly } from '../../src/lib/preferences';

describe('Chinese only preference', () => {
  it('is off until turned on, and remembers the choice', () => {
    localStorage.clear();
    expect(readChineseOnly(localStorage)).toBe(false);
    saveChineseOnly(localStorage, true);
    expect(readChineseOnly(localStorage)).toBe(true);
    saveChineseOnly(localStorage, false);
    expect(readChineseOnly(localStorage)).toBe(false);
  });

  it('defaults to off and ignores storage that throws or is missing', () => {
    const broken = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    } as unknown as Storage;
    expect(readChineseOnly(broken)).toBe(false);
    expect(() => {
      saveChineseOnly(broken, true);
    }).not.toThrow();
    expect(readChineseOnly(null)).toBe(false);
  });
});
