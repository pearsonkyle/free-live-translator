import { describe, expect, it } from 'vitest';
import { CHINESE_TARGETS, isChineseTarget, targetLang } from '../../src/mt/target';

describe('Chinese output targets', () => {
  it('tells the page which script each target is written in', () => {
    expect(targetLang('mandarin')).toBe('zh-Hans');
    expect(targetLang('cantonese')).toBe('zh-HK');
  });

  it('recognises only the known targets', () => {
    for (const target of CHINESE_TARGETS) {
      expect(isChineseTarget(target)).toBe(true);
    }
    expect(isChineseTarget('off')).toBe(false);
    expect(isChineseTarget(undefined)).toBe(false);
    expect(isChineseTarget(null)).toBe(false);
  });
});
