import type { ManifestOptions } from 'vite-plugin-pwa';

/**
 * Public path the app is served from. GitHub Pages project sites live under
 * /<repo-name>/, so every asset URL and the PWA scope must include it.
 */
export const BASE_PATH = '/translation-website/';

export const THEME_COLOR = '#0f172a';

export const pwaManifest: Partial<ManifestOptions> = {
  name: 'Live Translator',
  short_name: 'Translator',
  description: 'Offline Chinese (Mandarin and Cantonese) to English live translation.',
  lang: 'en',
  display: 'standalone',
  orientation: 'portrait',
  start_url: BASE_PATH,
  scope: BASE_PATH,
  theme_color: THEME_COLOR,
  background_color: THEME_COLOR,
  icons: [
    { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
};
