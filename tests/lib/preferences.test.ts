import { describe, expect, it } from 'vitest';
import {
  readChineseOnly,
  readMyEnglish,
  saveChineseOnly,
  saveMyEnglish,
} from '../../src/lib/preferences';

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

describe('Translate my English preference', () => {
  it('is off until chosen, and remembers Mandarin or Cantonese', () => {
    localStorage.clear();
    expect(readMyEnglish(localStorage)).toBe('off');
    saveMyEnglish(localStorage, 'cantonese');
    expect(readMyEnglish(localStorage)).toBe('cantonese');
    saveMyEnglish(localStorage, 'mandarin');
    expect(readMyEnglish(localStorage)).toBe('mandarin');
    saveMyEnglish(localStorage, 'off');
    expect(readMyEnglish(localStorage)).toBe('off');
  });

  it('treats an unknown stored value, or broken storage, as off', () => {
    localStorage.clear();
    localStorage.setItem('my-english', 'klingon');
    expect(readMyEnglish(localStorage)).toBe('off');
    const broken = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    } as unknown as Storage;
    expect(readMyEnglish(broken)).toBe('off');
    expect(() => {
      saveMyEnglish(broken, 'mandarin');
    }).not.toThrow();
    expect(readMyEnglish(null)).toBe('off');
  });
});
