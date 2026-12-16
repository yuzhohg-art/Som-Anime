export interface WatchProgressEntry {
  animeId: string;
  animeTitle: string;
  animePosterUrl: string;
  animeType: string;
  episodeId: string;
  episodeNumber: number;
  serverId: string;
  currentTime: number;
  duration: number;
  updatedAt: number;
}

const PROGRESS_STORAGE_KEY = 'kp_movies_watch_progress_v1';
const MAX_PROGRESS_ITEMS = 24;

export function getAllWatchProgress(): WatchProgressEntry[] {
  try {
    const raw = localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as WatchProgressEntry[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item) =>
          item &&
          item.animeId &&
          item.episodeId &&
          item.serverId &&
          Number.isFinite(item.currentTime) &&
          item.currentTime > 10
      )
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  } catch {
    return [];
  }
}

export function getEpisodeSavedProgress(
  animeId: string,
  episodeId: string
): WatchProgressEntry | null {
  const list = getAllWatchProgress();
  return list.find((p) => p.animeId === animeId && p.episodeId === episodeId) || null;
}

export function saveWatchProgress(entry: Omit<WatchProgressEntry, 'updatedAt'>): void {
  if (!entry.animeId || !entry.episodeId || !entry.serverId) return;
  if (!Number.isFinite(entry.currentTime) || entry.currentTime < 10) return;

  // If nearly finished (>= 95%), remove from Continue Watching
  if (entry.duration > 60 && entry.currentTime / entry.duration >= 0.95) {
    removeWatchProgress(entry.animeId, entry.episodeId);
    return;
  }

  try {
    const existing = getAllWatchProgress().filter(
      (item) => !(item.animeId === entry.animeId && item.episodeId === entry.episodeId)
    );
    const next: WatchProgressEntry[] = [
      { ...entry, updatedAt: Date.now() },
      ...existing,
    ].slice(0, MAX_PROGRESS_ITEMS);
    localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

export function removeWatchProgress(animeId: string, episodeId: string): void {
  try {
    const filtered = getAllWatchProgress().filter(
      (item) => !(item.animeId === animeId && item.episodeId === episodeId)
    );
    localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(filtered));
  } catch {
    // ignore
  }
}
