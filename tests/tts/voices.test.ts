import { describe, expect, it } from 'vitest';
import { findVoice, isVoiceId, pickVoice, VOICES } from '../../src/tts/voices';

describe('voice catalogue', () => {
  it('offers Mandarin, Cantonese and two English voices', () => {
    expect(VOICES.map((v) => `${v.id}:${v.language}:${v.gender}`)).toEqual([
      'zh-huayan:mandarin:female',
      'zh-cast:mandarin:male',
      'yue-xiaomai:cantonese:female',
      'en-lessac:en:female',
      'en-ryan:en:male',
    ]);
    expect(isVoiceId('en-ryan')).toBe(true);
    expect(isVoiceId('en-nobody')).toBe(false);
    expect(isVoiceId(3)).toBe(false);
    expect(findVoice('yue-xiaomai')?.vits.lexicon).toBe('lexicon.txt');
  });

  it('matches the ids the build script downloads', async () => {
    // @ts-expect-error -- plain JavaScript build script without types
    const { VOICES: built } = (await import('../../scripts/tts-config.mjs')) as {
      VOICES: { id: string }[];
    };
    expect(built.map((v) => v.id).sort()).toEqual(VOICES.map((v) => v.id).sort());
  });
});

describe('pickVoice', () => {
  const all = new Set(VOICES.map((v) => v.id));

  it('uses the chosen English voice, else any stored English voice', () => {
    expect(pickVoice('en', all, 'en-ryan')?.id).toBe('en-ryan');
    expect(pickVoice('en', new Set(['en-lessac']), 'en-ryan')?.id).toBe('en-lessac');
    expect(pickVoice('en', new Set(['zh-huayan']), 'en-ryan')).toBeNull();
  });

  it('reads Cantonese with the Cantonese voice, never substituting Mandarin', () => {
    expect(pickVoice('cantonese', all, 'en-lessac')?.id).toBe('yue-xiaomai');
    expect(pickVoice('cantonese', new Set(['zh-huayan']), 'en-lessac')).toBeNull();
    expect(pickVoice('cantonese', new Set(['en-lessac']), 'en-lessac')).toBeNull();
  });

  it('never reads Mandarin with the Cantonese voice', () => {
    expect(pickVoice('mandarin', all, 'en-lessac')?.id).toBe('zh-huayan');
    expect(pickVoice('mandarin', new Set(['yue-xiaomai']), 'en-lessac')).toBeNull();
  });
});
