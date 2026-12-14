import { describe, expect, it } from 'vitest';
import { contrastRatio, luminance } from '../../src/design/contrast';
import {
  isThemeId,
  resolveTheme,
  THEME_IDS,
  THEMES,
  themeVariables,
} from '../../src/design/themes';

const AA = 4.5;

describe('contrast', () => {
  it('matches the WCAG reference values', () => {
    expect(luminance('#FFFFFF')).toBeCloseTo(1);
    expect(luminance('#000000')).toBeCloseTo(0);
    expect(contrastRatio('#FFFFFF', '#000000')).toBeCloseTo(21);
    expect(contrastRatio('#777777', '#FFFFFF')).toBeCloseTo(4.48, 2);
  });
});

describe('themes', () => {
  it.each(THEME_IDS)('%s keeps every text colour readable (WCAG AA)', (id) => {
    const palette = THEMES[id];
    const backgrounds = { bg: palette.bg, surface: palette.surface, paper: palette.paper };
    const texts = {
      ink: palette.ink,
      soft: palette.soft,
      link: palette.link,
      shown: palette.shown,
      warnInk: palette.warnInk,
    };
    for (const [backgroundName, background] of Object.entries(backgrounds)) {
      for (const [textName, text] of Object.entries(texts)) {
        expect(
          contrastRatio(text, background),
          `${id}: ${textName} on ${backgroundName}`,
        ).toBeGreaterThanOrEqual(AA);
      }
      palette.tones.forEach((tone, i) => {
        expect(
          contrastRatio(tone, background),
          `${id}: tone ${String(i + 1)} on ${backgroundName}`,
        ).toBeGreaterThanOrEqual(AA);
      });
    }
    expect(
      contrastRatio(palette.accentInk, palette.accent),
      `${id}: text on accent`,
    ).toBeGreaterThanOrEqual(AA);
    expect(contrastRatio(palette.ink, palette.track), `${id}: ink on track`).toBeGreaterThanOrEqual(
      AA,
    );
    for (const fill of ['mandarin', 'cantonese'] as const) {
      expect(
        contrastRatio(palette.ink, palette[fill]),
        `${id}: ink on the ${fill} reading fill`,
      ).toBeGreaterThanOrEqual(AA);
    }
  });

  it('marks dark themes as dark', () => {
    for (const id of THEME_IDS) {
      const palette = THEMES[id];
      expect(palette.dark, id).toBe(luminance(palette.bg) < 0.2);
    }
  });

  it('follows the device in auto mode', () => {
    expect(resolveTheme('auto', false)).toBe('paper');
    expect(resolveTheme('auto', true)).toBe('ink');
    expect(resolveTheme('jade', true)).toBe('jade');
  });

  it('knows its own theme names', () => {
    expect(isThemeId('lantern')).toBe(true);
    expect(isThemeId('neon')).toBe(false);
    expect(isThemeId(3)).toBe(false);
  });

  it('drops borders and shadows to quiet ones in calm mode', () => {
    const loud = themeVariables(THEMES.paper, false);
    const calm = themeVariables(THEMES.paper, true);
    expect(loud['--bw']).toBe('2px');
    expect(calm['--bw']).toBe('1px');
    expect(calm['--shadow-m']).toBe('none');
    expect(loud['--shadow-m']).not.toBe('none');
    expect(calm['--c-border']).toBe(THEMES.paper.line);
    expect(loud['--tone-1']).toBe(THEMES.paper.tones[0]);
  });
});
