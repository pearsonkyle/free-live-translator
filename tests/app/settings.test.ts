import { beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_SETTINGS,
  parseSettings,
  pickSettings,
  readSettings,
  saveSettings,
  useSettings,
} from '../../src/app/settings';

describe('settings', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('starts from the defaults', () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings('')).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings('not json')).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings('42')).toEqual(DEFAULT_SETTINGS);
  });

  it('keeps good values and drops bad ones one by one', () => {
    const parsed = parseSettings(
      JSON.stringify({ theme: 'jade', calm: true, textSize: 'huge', dailyGoal: 15, track: 'both' }),
    );
    expect(parsed.theme).toBe('jade');
    expect(parsed.calm).toBe(true);
    expect(parsed.track).toBe('both');
    expect(parsed.textSize).toBe(DEFAULT_SETTINGS.textSize);
    expect(parsed.dailyGoal).toBe(DEFAULT_SETTINGS.dailyGoal);
  });

  it('starts light, and carries a turned-off study buddy over to the waveform', () => {
    expect(DEFAULT_SETTINGS.theme).toBe('paper');
    expect(DEFAULT_SETTINGS.voiceVisual).toBe('wave');
    expect(parseSettings(JSON.stringify({ buddy: 'off' })).voiceVisual).toBe('off');
    expect(parseSettings(JSON.stringify({ buddy: '3d' })).voiceVisual).toBe('wave');
    expect(parseSettings(JSON.stringify({ buddy: 'off', voiceVisual: 'wave' })).voiceVisual).toBe(
      'wave',
    );
    expect(parseSettings(JSON.stringify({ theme: 'auto' })).theme).toBe('auto');
  });

  it('uses retro scenes by default, and falls back from an unknown style', () => {
    expect(DEFAULT_SETTINGS.sceneStyle).toBe('retro');
    expect(parseSettings(JSON.stringify({ sceneStyle: 'storybook' })).sceneStyle).toBe('storybook');
    expect(parseSettings(JSON.stringify({ sceneStyle: 'neon' })).sceneStyle).toBe('retro');
    // Settings saved before the choice existed get the new default.
    expect(parseSettings(JSON.stringify({ theme: 'ink', calm: true })).sceneStyle).toBe('retro');
  });

  it('ignores fields it does not know', () => {
    const parsed = parseSettings(JSON.stringify({ theme: 'ink', secret: 'x' }));
    expect(parsed).not.toHaveProperty('secret');
    expect(parsed.theme).toBe('ink');
  });

  it('saves and reads back', () => {
    saveSettings(localStorage, { ...DEFAULT_SETTINGS, theme: 'lantern', hanziSize: 'xl' });
    expect(readSettings(localStorage)).toMatchObject({ theme: 'lantern', hanziSize: 'xl' });
  });

  it('copes without storage', () => {
    expect(readSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(() => {
      saveSettings(null, DEFAULT_SETTINGS);
    }).not.toThrow();
  });

  it('saves every change made through the store', () => {
    useSettings.getState().replace(DEFAULT_SETTINGS);
    useSettings.getState().update({ theme: 'porcelain', toneColours: false });
    expect(useSettings.getState().theme).toBe('porcelain');
    expect(readSettings(localStorage)).toMatchObject({ theme: 'porcelain', toneColours: false });
    expect(Object.keys(pickSettings(useSettings.getState())).sort()).toEqual(
      Object.keys(DEFAULT_SETTINGS).sort(),
    );
    useSettings.getState().replace(DEFAULT_SETTINGS);
  });
});
