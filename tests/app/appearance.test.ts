import { afterEach, describe, expect, it, vi } from 'vitest';
import { applyAppearance, motionReduced, startAppearance } from '../../src/app/appearance';
import { DEFAULT_SETTINGS, type Settings } from '../../src/app/settings';
import { THEMES } from '../../src/design/themes';

const light = { prefersDark: false, prefersReducedMotion: false };
const dark = { prefersDark: true, prefersReducedMotion: true };

function freshRoot(): HTMLElement {
  const meta = document.querySelector('meta[name="theme-color"]') ?? document.createElement('meta');
  meta.setAttribute('name', 'theme-color');
  document.head.append(meta);
  return document.documentElement;
}

describe('applyAppearance', () => {
  afterEach(() => {
    document.documentElement.removeAttribute('style');
  });

  it('puts the theme colours and comfort settings on the page', () => {
    const root = freshRoot();
    applyAppearance(root, { ...DEFAULT_SETTINGS, theme: 'jade', textSize: 'l' }, light);
    expect(root.style.getPropertyValue('--c-bg')).toBe(THEMES.jade.bg);
    expect(root.style.getPropertyValue('--text-scale')).toBe('1.15');
    expect(root.dataset['theme']).toBe('jade');
    expect(root.dataset['calm']).toBe('false');
    expect(root.style.colorScheme).toBe('light');
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe(
      THEMES.jade.bg,
    );
  });

  it('is light by default, whatever the device prefers', () => {
    const root = freshRoot();
    applyAppearance(root, DEFAULT_SETTINGS, dark);
    expect(root.dataset['theme']).toBe('paper');
    expect(root.style.colorScheme).toBe('light');
    expect(root.dataset['scheme']).toBe('light');
  });

  it('follows the device in auto mode, for colours and motion', () => {
    const root = freshRoot();
    const auto = { ...DEFAULT_SETTINGS, theme: 'auto' as const };
    applyAppearance(root, auto, dark);
    expect(root.dataset['theme']).toBe('ink');
    expect(root.style.colorScheme).toBe('dark');
    expect(root.dataset['scheme']).toBe('dark');
    expect(motionReduced(root)).toBe(true);
    applyAppearance(root, { ...auto, motion: 'full' }, dark);
    expect(motionReduced(root)).toBe(false);
    applyAppearance(root, { ...auto, motion: 'reduce' }, light);
    expect(root.dataset['theme']).toBe('paper');
    expect(motionReduced(root)).toBe(true);
  });

  it('quiets borders and shadows in calm mode', () => {
    const root = freshRoot();
    applyAppearance(root, { ...DEFAULT_SETTINGS, calm: true, hanziSize: 'xl' }, light);
    expect(root.dataset['calm']).toBe('true');
    expect(root.style.getPropertyValue('--shadow-m')).toBe('none');
    expect(root.style.getPropertyValue('--hanzi-scale')).toBe('1.5');
  });
});

describe('startAppearance', () => {
  it('applies now and again on every change, until stopped', () => {
    const root = freshRoot();
    let state: Settings = { ...DEFAULT_SETTINGS, theme: 'paper' };
    const listeners = new Set<(next: Settings) => void>();
    const store = {
      getState: () => state,
      subscribe: (listener: (next: Settings) => void) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
    };
    const query = { matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() };
    // jsdom has no matchMedia; give the page one for this test.
    Object.defineProperty(window, 'matchMedia', { configurable: true, value: vi.fn(() => query) });

    const stop = startAppearance(root, store);
    expect(root.dataset['theme']).toBe('paper');
    state = { ...state, theme: 'lantern' };
    listeners.forEach((listener) => {
      listener(state);
    });
    expect(root.dataset['theme']).toBe('lantern');
    expect(query.addEventListener).toHaveBeenCalledTimes(2);

    stop();
    expect(listeners.size).toBe(0);
    expect(query.removeEventListener).toHaveBeenCalledTimes(2);
    Reflect.deleteProperty(window, 'matchMedia');
  });
});
