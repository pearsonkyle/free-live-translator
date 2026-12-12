/**
 * Links to online videos the learner pastes: YouTube and Bilibili only, read
 * here without contacting either site.
 */

export type VideoLink =
  | { provider: 'youtube'; video: string; start: number }
  | { provider: 'bilibili'; video: string; part: number };

export const YOUTUBE_EMBED_ORIGIN = 'https://www.youtube-nocookie.com';
export const BILIBILI_EMBED_ORIGIN = 'https://player.bilibili.com';

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
const BILIBILI_ID = /^BV[A-Za-z0-9]{10}$/;
const YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtu.be',
  'www.youtube-nocookie.com',
  'youtube-nocookie.com',
]);
const BILIBILI_HOSTS = new Set(['bilibili.com', 'www.bilibili.com', 'm.bilibili.com']);

/** "90", "1m30s", "1h2m3s" → seconds; 0 when missing or unreadable. */
export function readStart(value: string | null): number {
  if (!value) {
    return 0;
  }
  if (/^\d+$/.test(value)) {
    return Number(value);
  }
  const match = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(value);
  if (!match || value === '') {
    return 0;
  }
  return Number(match[1] ?? 0) * 3600 + Number(match[2] ?? 0) * 60 + Number(match[3] ?? 0);
}

export function parseVideoLink(text: string): VideoLink | null {
  const trimmed = text.trim();
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase();
  const segments = url.pathname.split('/').filter((segment) => segment !== '');
  if (YOUTUBE_HOSTS.has(host)) {
    const candidate =
      host === 'youtu.be'
        ? segments[0]
        : segments[0] === 'watch' || segments.length === 0
          ? url.searchParams.get('v')
          : ['shorts', 'embed', 'live', 'v'].includes(segments[0] ?? '')
            ? segments[1]
            : null;
    if (candidate && YOUTUBE_ID.test(candidate)) {
      return {
        provider: 'youtube',
        video: candidate,
        start: readStart(url.searchParams.get('t') ?? url.searchParams.get('start')),
      };
    }
    return null;
  }
  if (BILIBILI_HOSTS.has(host) && segments[0] === 'video') {
    const candidate = segments[1];
    if (candidate && BILIBILI_ID.test(candidate)) {
      const part = Number(url.searchParams.get('p') ?? '1');
      return {
        provider: 'bilibili',
        video: candidate,
        part: Number.isInteger(part) && part >= 1 ? part : 1,
      };
    }
  }
  return null;
}

/** The embedded player. YouTube's is controlled from this page by messages. */
export function embedUrl(link: VideoLink, origin: string): string {
  if (link.provider === 'youtube') {
    const params = new URLSearchParams({
      enablejsapi: '1',
      playsinline: '1',
      rel: '0',
      origin,
    });
    if (link.start > 0) {
      params.set('start', String(Math.floor(link.start)));
    }
    return `${YOUTUBE_EMBED_ORIGIN}/embed/${link.video}?${params.toString()}`;
  }
  const params = new URLSearchParams({
    bvid: link.video,
    page: String(link.part),
    autoplay: '0',
  });
  return `${BILIBILI_EMBED_ORIGIN}/player.html?${params.toString()}`;
}

export function watchUrl(link: VideoLink): string {
  return link.provider === 'youtube'
    ? `https://www.youtube.com/watch?v=${link.video}`
    : `https://www.bilibili.com/video/${link.video}${link.part > 1 ? `?p=${String(link.part)}` : ''}`;
}

export function siteName(link: VideoLink): string {
  return link.provider === 'youtube' ? 'YouTube' : 'Bilibili';
}

export function embedHost(link: VideoLink): string {
  return new URL(link.provider === 'youtube' ? YOUTUBE_EMBED_ORIGIN : BILIBILI_EMBED_ORIGIN).host;
}
