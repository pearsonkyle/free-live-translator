/**
 * The policy for a page the model wrote. Scripts and styles must be inline and
 * nothing can be fetched. The app's own policy (index.html) also stops the
 * frame from navigating to another site.
 */
const POLICY = [
  "default-src 'none'",
  "script-src 'unsafe-inline'",
  "style-src 'unsafe-inline'",
  'img-src data: blob:',
  'media-src data: blob:',
  'font-src data:',
  "form-action 'none'",
  "base-uri 'none'",
].join('; ');

/** Removes tags that could fetch or redirect, then puts the policy first. */
export function sealedPage(html: string): string {
  const body = html
    .replace(/<meta\b[^>]*http-equiv[^>]*>/gi, '')
    .replace(/<link\b[^>]*>/gi, '')
    .replace(/<base\b[^>]*>/gi, '');
  return [
    '<!doctype html><html><head><meta charset="utf-8">',
    `<meta http-equiv="Content-Security-Policy" content="${POLICY}">`,
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<style>body{font-family:system-ui,sans-serif;margin:12px;line-height:1.5}</style>',
    `</head><body>${body}</body></html>`,
  ].join('');
}
