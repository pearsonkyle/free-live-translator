import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BASE_PATH, pwaManifest, resolveBasePath } from '../../src/config/pwa';

const root = resolve(__dirname, '../..');

describe('PWA config', () => {
  it('serves from the GitHub Pages repo subpath', () => {
    expect(BASE_PATH).toBe('/free-live-translator/');
  });

  it('opens standalone, scoped to the base path', () => {
    expect(pwaManifest.display).toBe('standalone');
    expect(pwaManifest.start_url).toBe(BASE_PATH);
    expect(pwaManifest.scope).toBe(BASE_PATH);
    expect(pwaManifest.orientation).toBe('any');
  });

  it('opens text shared from Android in the Reader', () => {
    expect(pwaManifest.share_target).toEqual({
      action: `${BASE_PATH}read`,
      method: 'GET',
      params: { title: 'title', text: 'text', url: 'url' },
    });
  });

  it('declares 192 px, 512 px and maskable icons that exist in public/', () => {
    const icons = pwaManifest.icons ?? [];
    const sizes = icons.map((icon) => icon.sizes);
    expect(sizes).toEqual(expect.arrayContaining(['192x192', '512x512']));
    expect(icons.some((icon) => icon.purpose === 'maskable')).toBe(true);
    for (const icon of icons) {
      expect(existsSync(resolve(root, 'public', icon.src)), icon.src).toBe(true);
    }
  });
});

describe('index.html', () => {
  const html = readFileSync(resolve(root, 'index.html'), 'utf8');

  it('has the iOS home-screen tags', () => {
    expect(html).toContain('rel="apple-touch-icon"');
    expect(html).toContain('name="apple-mobile-web-app-capable"');
    expect(html).toContain('viewport-fit=cover');
  });

  it('ships an apple-touch-icon file', () => {
    expect(existsSync(resolve(root, 'public/icons/apple-touch-icon.png'))).toBe(true);
  });
});

describe('resolveBasePath', () => {
  it('defaults to the GitHub Pages subpath', () => {
    expect(resolveBasePath(undefined)).toBe('/free-live-translator/');
    expect(resolveBasePath('')).toBe('/free-live-translator/');
  });

  it('accepts root for hosts that serve from /', () => {
    expect(resolveBasePath('/')).toBe('/');
  });

  it('adds missing leading and trailing slashes', () => {
    expect(resolveBasePath('app')).toBe('/app/');
    expect(resolveBasePath('/app')).toBe('/app/');
  });

  it('rejects unsafe values', () => {
    expect(() => resolveBasePath('https://evil.example/')).toThrow();
    expect(() => resolveBasePath('/a/../b/')).toThrow();
    expect(() => resolveBasePath('/a b/')).toThrow();
  });
});
