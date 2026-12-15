import { VideoServer } from '../types/anime';

const EMBED_HOST_PATTERNS = [
  'youtube.com',
  'youtu.be',
  'drive.google.com',
  'filemoon.',
  'streamtape.',
  'strtape.',
  'doodstream.',
  'dood.',
  'd000d.',
  'ds2play.',
  'mp4upload.',
  'ok.ru',
  'vimeo.com',
  'dailymotion.com',
  '/embed/',
];

export function extractCleanVideoUrl(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';

  // If an entire <iframe ... src="..."> tag is pasted, extract only the src URL
  if (/<iframe/i.test(trimmed)) {
    const quotedMatch = trimmed.match(/src\s*=\s*["']([^"']+)["']/i);
    const unquotedMatch = trimmed.match(/src\s*=\s*([^\s>]+)/i);
    const extracted = (quotedMatch?.[1] || unquotedMatch?.[1] || '').trim();
    if (extracted) {
      return extracted.startsWith('//') ? `https:${extracted}` : extracted;
    }
  }

  return trimmed.startsWith('//') ? `https:${trimmed}` : trimmed;
}

export function resolveServerUrl(
  server: (Partial<VideoServer> & { videoUrl?: string }) | null | undefined
): string {
  if (!server) return '';
  const raw = server.url || server.videoUrl || '';
  return extractCleanVideoUrl(raw);
}

export function hasDirectVideoExtension(url: string): boolean {
  const clean = extractCleanVideoUrl(url);
  if (!clean) return false;
  try {
    const path = new URL(clean).pathname.toLowerCase();
    return path.endsWith('.mp4') || path.endsWith('.m3u8') || path.endsWith('.webm');
  } catch {
    const withoutQuery = clean.split(/[?#]/)[0].toLowerCase();
    return (
      withoutQuery.endsWith('.mp4') ||
      withoutQuery.endsWith('.m3u8') ||
      withoutQuery.endsWith('.webm')
    );
  }
}

export function isHlsStreamUrl(url: string): boolean {
  const clean = extractCleanVideoUrl(url).toLowerCase();
  return clean.includes('.m3u8');
}

export function isKnownEmbedHost(url: string): boolean {
  const clean = extractCleanVideoUrl(url);
  if (!clean || hasDirectVideoExtension(clean)) return false;
  const lower = clean.toLowerCase();
  return EMBED_HOST_PATTERNS.some((pattern) => lower.includes(pattern));
}

export function isEmbedServerOrUrl(
  server: Partial<VideoServer> | null | undefined,
  activeUrl: string
): boolean {
  if (server?.type === 'embed') return true;
  return isKnownEmbedHost(activeUrl);
}

export function normalizeEmbedUrl(rawUrl: string): string {
  const clean = extractCleanVideoUrl(rawUrl);
  if (!clean) return '';
  try {
    const u = new URL(clean);
    const host = u.hostname.toLowerCase();

    if (host.includes('youtube.com')) {
      const v = u.searchParams.get('v');
      if (v) return `https://www.youtube.com/embed/${v}`;
      if (u.pathname.startsWith('/shorts/')) {
        const id = u.pathname.replace('/shorts/', '').split('/')[0];
        if (id) return `https://www.youtube.com/embed/${id}`;
      }
    }

    if (host.includes('youtu.be')) {
      const id = u.pathname.replace(/^\/+/, '').split('/')[0];
      if (id) return `https://www.youtube.com/embed/${id}`;
    }

    if (host.includes('drive.google.com')) {
      const fileMatch = u.pathname.match(/\/file\/d\/([^/]+)/);
      if (fileMatch?.[1]) {
        return `https://drive.google.com/file/d/${fileMatch[1]}/preview`;
      }
      const openId = u.searchParams.get('id');
      if (openId) {
        return `https://drive.google.com/file/d/${openId}/preview`;
      }
    }

    if (host === 'ok.ru' || host.endsWith('.ok.ru')) {
      const match = u.pathname.match(/^\/video\/(\d+)/);
      if (match?.[1]) {
        return `https://ok.ru/videoembed/${match[1]}`;
      }
    }
  } catch {
    return clean;
  }
  return clean;
}
