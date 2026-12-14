import { describe, expect, it } from 'vitest';
import {
  readChineseOnly,
  readMyChinese,
  readMyEnglish,
  resolveMyEnglish,
  saveChineseOnly,
  saveMyChinese,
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
  it('follows the learning track until chosen, and remembers off, Mandarin or Cantonese', () => {
    localStorage.clear();
    expect(readMyEnglish(localStorage)).toBe('track');
    saveMyEnglish(localStorage, 'cantonese');
    expect(readMyEnglish(localStorage)).toBe('cantonese');
    saveMyEnglish(localStorage, 'mandarin');
    expect(readMyEnglish(localStorage)).toBe('mandarin');
    saveMyEnglish(localStorage, 'off');
    expect(readMyEnglish(localStorage)).toBe('off');
    saveMyEnglish(localStorage, 'track');
    expect(localStorage.getItem('my-english')).toBeNull();
    expect(readMyEnglish(localStorage)).toBe('track');
  });

  it('treats an unknown stored value, or broken storage, as following the track', () => {
    localStorage.clear();
    localStorage.setItem('my-english', 'klingon');
    expect(readMyEnglish(localStorage)).toBe('track');
    const broken = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
    } as unknown as Storage;
    expect(readMyEnglish(broken)).toBe('track');
    expect(() => {
      saveMyEnglish(broken, 'mandarin');
      saveMyEnglish(broken, 'track');
    }).not.toThrow();
    expect(readMyEnglish(null)).toBe('track');
  });

  it('turns the track into Mandarin or Cantonese, and keeps a choice as it is', () => {
    expect(resolveMyEnglish('track', 'mandarin')).toBe('mandarin');
    expect(resolveMyEnglish('track', 'both')).toBe('mandarin');
    expect(resolveMyEnglish('track', 'cantonese')).toBe('cantonese');
    expect(resolveMyEnglish('off', 'cantonese')).toBe('off');
    expect(resolveMyEnglish('mandarin', 'cantonese')).toBe('mandarin');
  });
});

describe('voice preferences', () => {
  it('remembers the English voice, ignoring ids that are no longer offered', async () => {
    const { readEnglishVoice, saveEnglishVoice } = await import('../../src/lib/preferences');
    localStorage.clear();
    const isEnglish = (id: string): boolean => id === 'en-ryan' || id === 'en-lessac';
    expect(readEnglishVoice(localStorage, isEnglish)).toBeNull();
    saveEnglishVoice(localStorage, 'en-ryan');
    expect(readEnglishVoice(localStorage, isEnglish)).toBe('en-ryan');
    localStorage.setItem('english-voice', 'en-gone');
    expect(readEnglishVoice(localStorage, isEnglish)).toBeNull();
    expect(readEnglishVoice(null, isEnglish)).toBeNull();
  });

  it('keeps reading aloud off until turned on', async () => {
    const { readReadAloud, saveReadAloud } = await import('../../src/lib/preferences');
    localStorage.clear();
    expect(readReadAloud(localStorage)).toBe(false);
    saveReadAloud(localStorage, true);
    expect(readReadAloud(localStorage)).toBe(true);
    saveReadAloud(localStorage, false);
    expect(readReadAloud(localStorage)).toBe(false);
  });
});

describe('Show my Chinese in English preference', () => {
  it('is off until turned on, and remembers the choice', () => {
    localStorage.clear();
    expect(readMyChinese(localStorage)).toBe(false);
    saveMyChinese(localStorage, true);
    expect(readMyChinese(localStorage)).toBe(true);
    saveMyChinese(localStorage, false);
    expect(readMyChinese(localStorage)).toBe(false);
  });

  it('defaults to off with storage that throws or is missing', () => {
    const broken = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    } as unknown as Storage;
    expect(readMyChinese(broken)).toBe(false);
    expect(() => {
      saveMyChinese(broken, true);
    }).not.toThrow();
    expect(readMyChinese(null)).toBe(false);
  });
});
