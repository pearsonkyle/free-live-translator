import type { ManifestOptions } from 'vite-plugin-pwa';

export const DEFAULT_BASE_PATH = '/free-live-translator/';

const SAFE_PATH = /^\/(?:[A-Za-z0-9._~-]+\/)*$/;

/**
 * Normalise and validate a public base path. GitHub Pages project sites live
 * under /<repo-name>/. The standalone Space and a custom domain use '/'.
 */
export function resolveBasePath(input: string | undefined): string {
  const raw = input?.trim() ?? '';
  if (raw === '') {
    return DEFAULT_BASE_PATH;
  }
  const withLeading = raw.startsWith('/') ? raw : `/${raw}`;
  const path = withLeading.endsWith('/') ? withLeading : `${withLeading}/`;
  if (!SAFE_PATH.test(path) || path.split('/').some((part) => part === '..' || part === '.')) {
    throw new Error(`Invalid BASE_PATH: ${JSON.stringify(input)}`);
  }
  return path;
}

/**
 * Public path the app is served from, set at build time with the BASE_PATH
 * environment variable. Every asset URL and the PWA scope include it.
 */
export const BASE_PATH = resolveBasePath(process.env['BASE_PATH']);

/** The Paper theme's page colour; the page sets the live theme's colour itself. */
export const THEME_COLOR = '#e9e6dd';

export const pwaManifest: Partial<ManifestOptions> = {
  name: 'Live Translator',
  short_name: 'Translator',
  description:
    'Free, offline live translation between Chinese (Mandarin and Cantonese) and English, and a place to learn to read, speak and write Chinese.',
  lang: 'en',
  display: 'standalone',
  // Phones in either orientation, tablets and desktops all get a layout.
  orientation: 'any',
  start_url: BASE_PATH,
  scope: BASE_PATH,
  theme_color: THEME_COLOR,
  background_color: THEME_COLOR,
  // Android's share sheet: text shared to the app opens in the Reader.
  share_target: {
    action: `${BASE_PATH}read`,
    method: 'GET',
    params: { title: 'title', text: 'text', url: 'url' },
  },
  icons: [
    { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
};
