import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  documentId,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  Anime,
  CommentItem,
  Episode,
  EpisodeSubtitles,
  FIELD_LIMITS,
  SUBTITLE_LANGUAGES,
  SubtitleTrack,
  UserProfile,
  WatchlistEntry,
  WatchlistStatus,
} from '../types/anime';

const LOCAL_WATCHED_KEY = 'som_anime_watched_v1';
const CACHE_TTL_MS = 45_000;

let animesCache: { data: Anime[]; ts: number } | null = null;
const animeByIdCache = new Map<string, { data: Anime | null; ts: number }>();
const episodesCache = new Map<string, { data: Episode[]; ts: number }>();

export function invalidateCatalogCache(animeId?: string): void {
  animesCache = null;
  if (animeId) {
    animeByIdCache.delete(animeId);
    episodesCache.delete(animeId);
  } else {
    animeByIdCache.clear();
    episodesCache.clear();
  }
}

function clip(val: string | undefined, max: number): string {
  return (val || '').trim().slice(0, max);
}

export function generateNewAnimeId(): string {
  return doc(collection(db, 'animes')).id;
}

export function getLocalWatchedMap(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(LOCAL_WATCHED_KEY);
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

export function toggleLocalWatched(animeId: string, episodeId: string): boolean {
  const key = `${animeId}_${episodeId}`;
  const current = getLocalWatchedMap();
  const nextVal = !current[key];
  if (nextVal) {
    current[key] = true;
  } else {
    delete current[key];
  }
  try {
    localStorage.setItem(LOCAL_WATCHED_KEY, JSON.stringify(current));
  } catch {
    // ignore storage quota errors
  }
  return nextVal;
}

// --- ANIMES ---

export async function fetchAnimes(forceRefresh = false, maxItems = 100): Promise<Anime[]> {
  if (!forceRefresh && animesCache && Date.now() - animesCache.ts < CACHE_TTL_MS) {
    return animesCache.data;
  }
  const path = 'animes';
  try {
    const q = query(
      collection(db, path),
      orderBy('updatedAt', 'desc'),
      orderBy(documentId()),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Anime, 'id'>) }));
    animesCache = { data: list, ts: Date.now() };
    const now = Date.now();
    list.forEach((a) => animeByIdCache.set(a.id, { data: a, ts: now }));
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAnimeById(animeId: string, forceRefresh = false): Promise<Anime | null> {
  const cached = animeByIdCache.get(animeId);
  if (!forceRefresh && cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached.data;
  }
  const path = `animes/${animeId}`;
  try {
    const snap = await getDoc(doc(db, 'animes', animeId));
    const item = snap.exists() ? ({ id: snap.id, ...(snap.data() as Omit<Anime, 'id'>) }) : null;
    animeByIdCache.set(animeId, { data: item, ts: Date.now() });
    return item;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export type AnimeInput = Omit<
  Anime,
  'id' | 'ratingSum' | 'ratingCount' | 'averageRating' | 'createdAt' | 'updatedAt' | 'latestEpisodeNumber' | 'latestEpisodeSuffix'
>;

export async function createAnime(input: AnimeInput, customId?: string): Promise<string> {
  const animeId = customId || generateNewAnimeId();
  const path = `animes/${animeId}`;
  const payload = {
    title: clip(input.title, FIELD_LIMITS.TITLE_MAX),
    englishTitle: clip(input.englishTitle, FIELD_LIMITS.TITLE_MAX),
    posterUrl: (input.posterUrl || '').trim().slice(0, FIELD_LIMITS.POSTER_MAX),
    synopsis: clip(input.synopsis, FIELD_LIMITS.SYNOPSIS_MAX),
    status: input.status,
    type: input.type,
    season: clip(input.season, FIELD_LIMITS.SEASON_MAX),
    year: Number(input.year) || new Date().getFullYear(),
    episodeCount: Math.max(0, Math.min(5000, Number(input.episodeCount) || 0)),
    latestEpisodeNumber: 0,
    latestEpisodeSuffix: '',
    ageRating: clip(input.ageRating, FIELD_LIMITS.AGE_RATING_MAX),
    genres: (input.genres || []).slice(0, FIELD_LIMITS.GENRES_MAX).map((g) => g.slice(0, 50)),
    source: clip(input.source, FIELD_LIMITS.SOURCE_MAX),
    duration: clip(input.duration, FIELD_LIMITS.DURATION_MAX),
    startDate: clip(input.startDate, FIELD_LIMITS.DATE_MAX),
    endDate: clip(input.endDate, FIELD_LIMITS.DATE_MAX),
    studio: clip(input.studio, FIELD_LIMITS.STUDIO_MAX),
    malScore: Math.max(0, Math.min(10, Number(input.malScore) || 0)),
    malVotes: Math.max(0, Math.min(10000000, Number(input.malVotes) || 0)),
    trailerUrl: clip(input.trailerUrl, FIELD_LIMITS.TRAILER_MAX),
    contentRating: input.contentRating,
    ratingSum: 0,
    ratingCount: 0,
    averageRating: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'animes', animeId), payload);
    invalidateCatalogCache();
    return animeId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAnime(animeId: string, input: AnimeInput): Promise<void> {
  const path = `animes/${animeId}`;
  try {
    await updateDoc(doc(db, 'animes', animeId), {
      title: clip(input.title, FIELD_LIMITS.TITLE_MAX),
      englishTitle: clip(input.englishTitle, FIELD_LIMITS.TITLE_MAX),
      posterUrl: (input.posterUrl || '').trim().slice(0, FIELD_LIMITS.POSTER_MAX),
      synopsis: clip(input.synopsis, FIELD_LIMITS.SYNOPSIS_MAX),
      status: input.status,
      type: input.type,
      season: clip(input.season, FIELD_LIMITS.SEASON_MAX),
      year: Number(input.year) || new Date().getFullYear(),
      episodeCount: Math.max(0, Math.min(5000, Number(input.episodeCount) || 0)),
      ageRating: clip(input.ageRating, FIELD_LIMITS.AGE_RATING_MAX),
      genres: (input.genres || []).slice(0, FIELD_LIMITS.GENRES_MAX).map((g) => g.slice(0, 50)),
      source: clip(input.source, FIELD_LIMITS.SOURCE_MAX),
      duration: clip(input.duration, FIELD_LIMITS.DURATION_MAX),
      startDate: clip(input.startDate, FIELD_LIMITS.DATE_MAX),
      endDate: clip(input.endDate, FIELD_LIMITS.DATE_MAX),
      studio: clip(input.studio, FIELD_LIMITS.STUDIO_MAX),
      malScore: Math.max(0, Math.min(10, Number(input.malScore) || 0)),
      malVotes: Math.max(0, Math.min(10000000, Number(input.malVotes) || 0)),
      trailerUrl: clip(input.trailerUrl, FIELD_LIMITS.TRAILER_MAX),
      contentRating: input.contentRating,
      updatedAt: serverTimestamp(),
    });
    invalidateCatalogCache(animeId);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAnime(animeId: string): Promise<void> {
  const path = `animes/${animeId}`;
  try {
    const epsSnap = await getDocs(collection(db, `animes/${animeId}/episodes`));
    const batch = writeBatch(db);
    epsSnap.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, 'animes', animeId));
    await batch.commit();
    invalidateCatalogCache(animeId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- EPISODES ---

export async function fetchEpisodes(animeId: string, forceRefresh = false): Promise<Episode[]> {
  const cached = episodesCache.get(animeId);
  if (!forceRefresh && cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached.data;
  }
  const path = `animes/${animeId}/episodes`;
  try {
    const q = query(
      collection(db, path),
      orderBy('episodeNumber', 'desc'),
      orderBy(documentId()),
      limit(500)
    );
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Episode, 'id'>) }));
    episodesCache.set(animeId, { data: list, ts: Date.now() });
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchEpisodeById(animeId: string, episodeId: string): Promise<Episode | null> {
  const cached = episodesCache.get(animeId);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    const hit = cached.data.find((e) => e.id === episodeId);
    if (hit) return hit;
  }
  const path = `animes/${animeId}/episodes/${episodeId}`;
  try {
    const snap = await getDoc(doc(db, 'animes', animeId, 'episodes', episodeId));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<Episode, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

async function syncAnimeLatestEpisode(animeId: string): Promise<void> {
  const epsSnap = await getDocs(
    query(collection(db, `animes/${animeId}/episodes`), orderBy('episodeNumber', 'desc'), limit(1))
  );
  const latest = epsSnap.docs[0]?.data() as Omit<Episode, 'id'> | undefined;
  await updateDoc(doc(db, 'animes', animeId), {
    latestEpisodeNumber: latest ? latest.episodeNumber : 0,
    latestEpisodeSuffix: latest ? latest.suffix || '' : '',
    updatedAt: serverTimestamp(),
  });
  invalidateCatalogCache(animeId);
}

function sanitizeSubtitles(input?: EpisodeSubtitles): EpisodeSubtitles {
  const result: EpisodeSubtitles = {};
  if (!input) return result;

  for (const lang of SUBTITLE_LANGUAGES) {
    const track = input[lang.code];
    if (!track) continue;

    const cleanContent = (track.content || '')
      .replace(/^\uFEFF/, '')
      .slice(0, FIELD_LIMITS.SUBTITLE_CONTENT_MAX);
    const cleanUrl = clip(track.url, FIELD_LIMITS.SUBTITLE_URL_MAX);

    if (!cleanContent.trim() && !cleanUrl) continue;

    const sanitizedTrack: SubtitleTrack = {
      label: clip(track.label, 40) || lang.label,
    };
    if (cleanContent.trim()) {
      sanitizedTrack.content = cleanContent;
    }
    if (cleanUrl) {
      sanitizedTrack.url = cleanUrl;
    }
    result[lang.code] = sanitizedTrack;
  }

  return result;
}

export async function createEpisode(
  animeId: string,
  input: Pick<Episode, 'episodeNumber' | 'suffix' | 'servers' | 'subtitles'>
): Promise<string> {
  const path = `animes/${animeId}/episodes`;
  try {
    const ref = await addDoc(collection(db, path), {
      animeId,
      episodeNumber: Math.max(1, Math.min(5000, Number(input.episodeNumber) || 1)),
      suffix: clip(input.suffix, FIELD_LIMITS.SUFFIX_MAX),
      servers: (input.servers || []).slice(0, FIELD_LIMITS.SERVERS_MAX).map((s) => ({
        ...s,
        name: clip(s.name, 80) || 'Server',
        url: clip(s.url, FIELD_LIMITS.SERVER_URL_MAX),
        downloadUrl: clip(s.downloadUrl, FIELD_LIMITS.SERVER_URL_MAX),
      })),
      subtitles: sanitizeSubtitles(input.subtitles),
      ratingSum: 0,
      ratingCount: 0,
      averageRating: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await syncAnimeLatestEpisode(animeId);
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateEpisode(
  animeId: string,
  episodeId: string,
  input: Pick<Episode, 'episodeNumber' | 'suffix' | 'servers' | 'subtitles'>
): Promise<void> {
  const path = `animes/${animeId}/episodes/${episodeId}`;
  try {
    await updateDoc(doc(db, 'animes', animeId, 'episodes', episodeId), {
      episodeNumber: Math.max(1, Math.min(5000, Number(input.episodeNumber) || 1)),
      suffix: clip(input.suffix, FIELD_LIMITS.SUFFIX_MAX),
      servers: (input.servers || []).slice(0, FIELD_LIMITS.SERVERS_MAX).map((s) => ({
        ...s,
        name: clip(s.name, 80) || 'Server',
        url: clip(s.url, FIELD_LIMITS.SERVER_URL_MAX),
        downloadUrl: clip(s.downloadUrl, FIELD_LIMITS.SERVER_URL_MAX),
      })),
      subtitles: sanitizeSubtitles(input.subtitles),
      updatedAt: serverTimestamp(),
    });
    await syncAnimeLatestEpisode(animeId);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteEpisode(animeId: string, episodeId: string): Promise<void> {
  const path = `animes/${animeId}/episodes/${episodeId}`;
  try {
    await deleteDoc(doc(db, 'animes', animeId, 'episodes', episodeId));
    await syncAnimeLatestEpisode(animeId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- RATINGS (ATOMIC TRANSACTIONS) ---

export async function fetchUserAnimeRating(animeId: string, userId: string): Promise<number | null> {
  const path = `animes/${animeId}/ratings/${userId}`;
  try {
    const snap = await getDoc(doc(db, 'animes', animeId, 'ratings', userId));
    if (!snap.exists()) return null;
    return Number(snap.data().score) || null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function submitAnimeRating(
  animeId: string,
  userId: string,
  score: number
): Promise<{ averageRating: number; ratingCount: number }> {
  const path = `animes/${animeId}/ratings/${userId}`;
  const clampedScore = Math.max(1, Math.min(10, Math.round(score)));
  try {
    const res = await runTransaction(db, async (tx) => {
      const animeRef = doc(db, 'animes', animeId);
      const ratingRef = doc(db, 'animes', animeId, 'ratings', userId);
      const [animeSnap, ratingSnap] = await Promise.all([tx.get(animeRef), tx.get(ratingRef)]);
      if (!animeSnap.exists()) throw new Error('Anime lama helin');

      const animeData = animeSnap.data() as Omit<Anime, 'id'>;
      const oldScore = ratingSnap.exists() ? Number(ratingSnap.data().score) || 0 : null;

      let nextSum = Number(animeData.ratingSum) || 0;
      let nextCount = Number(animeData.ratingCount) || 0;

      if (oldScore !== null) {
        nextSum = Math.max(0, nextSum - oldScore + clampedScore);
      } else {
        nextSum += clampedScore;
        nextCount += 1;
      }
      const nextAvg = nextCount > 0 ? Number((nextSum / nextCount).toFixed(2)) : 0;

      if (ratingSnap.exists()) {
        tx.update(ratingRef, { score: clampedScore, updatedAt: serverTimestamp() });
      } else {
        tx.set(ratingRef, {
          userId,
          animeId,
          score: clampedScore,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      tx.update(animeRef, {
        ratingSum: nextSum,
        ratingCount: nextCount,
        averageRating: nextAvg,
        updatedAt: serverTimestamp(),
      });

      return { averageRating: nextAvg, ratingCount: nextCount };
    });
    invalidateCatalogCache(animeId);
    return res;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchUserEpisodeRating(
  animeId: string,
  episodeId: string,
  userId: string
): Promise<number | null> {
  const path = `animes/${animeId}/episodes/${episodeId}/ratings/${userId}`;
  try {
    const snap = await getDoc(doc(db, 'animes', animeId, 'episodes', episodeId, 'ratings', userId));
    if (!snap.exists()) return null;
    const val = snap.data().score;
    return typeof val === 'number' ? val : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function submitEpisodeRating(
  animeId: string,
  episodeId: string,
  userId: string,
  score: number
): Promise<{ averageRating: number; ratingCount: number }> {
  const path = `animes/${animeId}/episodes/${episodeId}/ratings/${userId}`;
  const clampedScore = Math.max(0, Math.min(10, Math.round(score)));
  try {
    const res = await runTransaction(db, async (tx) => {
      const epRef = doc(db, 'animes', animeId, 'episodes', episodeId);
      const ratingRef = doc(db, 'animes', animeId, 'episodes', episodeId, 'ratings', userId);
      const [epSnap, ratingSnap] = await Promise.all([tx.get(epRef), tx.get(ratingRef)]);
      if (!epSnap.exists()) throw new Error('Xalqadda lama helin');

      const epData = epSnap.data() as Omit<Episode, 'id'>;
      const oldScore = ratingSnap.exists() ? Number(ratingSnap.data().score) : null;

      let nextSum = Number(epData.ratingSum) || 0;
      let nextCount = Number(epData.ratingCount) || 0;

      if (oldScore !== null) {
        nextSum = Math.max(0, nextSum - oldScore + clampedScore);
      } else {
        nextSum += clampedScore;
        nextCount += 1;
      }
      const nextAvg = nextCount > 0 ? Number((nextSum / nextCount).toFixed(2)) : 0;

      if (ratingSnap.exists()) {
        tx.update(ratingRef, { score: clampedScore, updatedAt: serverTimestamp() });
      } else {
        tx.set(ratingRef, {
          userId,
          animeId,
          episodeId,
          score: clampedScore,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      tx.update(epRef, {
        ratingSum: nextSum,
        ratingCount: nextCount,
        averageRating: nextAvg,
        updatedAt: serverTimestamp(),
      });

      return { averageRating: nextAvg, ratingCount: nextCount };
    });
    episodesCache.delete(animeId);
    return res;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- COMMENTS ---

export async function fetchComments(animeId: string, episodeId = ''): Promise<CommentItem[]> {
  const path = 'comments';
  try {
    const q = query(
      collection(db, path),
      where('animeId', '==', animeId),
      where('episodeId', '==', episodeId),
      orderBy('createdAt', 'desc'),
      orderBy(documentId()),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CommentItem, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addComment(params: {
  animeId: string;
  episodeId?: string;
  episodeNumber?: number;
  userId: string;
  authorName: string;
  text: string;
}): Promise<string> {
  const path = 'comments';
  const cleanText = clip(params.text, FIELD_LIMITS.COMMENT_MAX);
  if (!cleanText) throw new Error('Faalladu ma noqon karto mid madhan');
  try {
    const ref = await addDoc(collection(db, path), {
      animeId: params.animeId,
      episodeId: params.episodeId || '',
      episodeNumber: params.episodeNumber || 0,
      userId: params.userId,
      authorName: clip(params.authorName, FIELD_LIMITS.DISPLAY_NAME_MAX) || 'Isticmaale',
      text: cleanText,
      createdAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteComment(commentId: string): Promise<void> {
  const path = `comments/${commentId}`;
  try {
    await deleteDoc(doc(db, 'comments', commentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- WATCHLIST & FAVORITES ---

export async function fetchWatchlist(userId: string): Promise<WatchlistEntry[]> {
  const path = `users/${userId}/watchlist`;
  try {
    const q = query(
      collection(db, path),
      where('userId', '==', userId),
      orderBy('updatedAt', 'desc'),
      orderBy(documentId()),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as WatchlistEntry);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchWatchlistEntry(
  userId: string,
  animeId: string
): Promise<WatchlistEntry | null> {
  const path = `users/${userId}/watchlist/${animeId}`;
  try {
    const snap = await getDoc(doc(db, 'users', userId, 'watchlist', animeId));
    return snap.exists() ? (snap.data() as WatchlistEntry) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function upsertWatchlistEntry(params: {
  userId: string;
  anime: Anime;
  status: WatchlistStatus;
  isFavorite: boolean;
}): Promise<void> {
  const { userId, anime, status, isFavorite } = params;
  const path = `users/${userId}/watchlist/${anime.id}`;
  try {
    if (status === 'None' && !isFavorite) {
      await deleteDoc(doc(db, 'users', userId, 'watchlist', anime.id));
      return;
    }
    const existingSnap = await getDoc(doc(db, 'users', userId, 'watchlist', anime.id));
    const payload = {
      userId,
      animeId: anime.id,
      animeTitle: clip(anime.title, FIELD_LIMITS.TITLE_MAX),
      animePosterUrl: anime.posterUrl.slice(0, FIELD_LIMITS.POSTER_MAX),
      animeStatus: clip(anime.status, 40),
      animeAverageRating: Number(anime.averageRating) || 0,
      status,
      isFavorite,
      updatedAt: serverTimestamp(),
    };
    if (existingSnap.exists()) {
      await updateDoc(doc(db, 'users', userId, 'watchlist', anime.id), {
        animeTitle: payload.animeTitle,
        animePosterUrl: payload.animePosterUrl,
        animeStatus: payload.animeStatus,
        animeAverageRating: payload.animeAverageRating,
        status: payload.status,
        isFavorite: payload.isFavorite,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'users', userId, 'watchlist', anime.id), payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- WATCHED EPISODES ---

export async function fetchWatchedEpisodes(
  userId: string,
  animeId: string
): Promise<Record<string, boolean>> {
  const path = `users/${userId}/watched`;
  try {
    const q = query(
      collection(db, path),
      where('userId', '==', userId),
      where('animeId', '==', animeId),
      limit(500)
    );
    const snap = await getDocs(q);
    const map: Record<string, boolean> = {};
    snap.docs.forEach((d) => {
      const data = d.data();
      if (data.watched) {
        map[`${data.animeId}_${data.episodeId}`] = true;
      }
    });
    return map;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function toggleUserWatchedEpisode(
  userId: string,
  animeId: string,
  episodeId: string,
  nextWatched: boolean
): Promise<void> {
  const episodeKey = `${animeId}_${episodeId}`;
  const path = `users/${userId}/watched/${episodeKey}`;
  try {
    const ref = doc(db, 'users', userId, 'watched', episodeKey);
    if (!nextWatched) {
      await deleteDoc(ref);
      return;
    }
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, { watched: true, updatedAt: serverTimestamp() });
    } else {
      await setDoc(ref, {
        userId,
        animeId,
        episodeId,
        watched: true,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- ADMIN STATS & MODERATION ---

export async function fetchAdminOverview(): Promise<{
  totalAnimes: number;
  totalEpisodes: number;
  totalUsers: number;
  totalComments: number;
}> {
  try {
    const [animesCountSnap, usersCountSnap, commentsCountSnap, animesSnap] = await Promise.all([
      getCountFromServer(collection(db, 'animes')),
      getCountFromServer(collection(db, 'users')),
      getCountFromServer(collection(db, 'comments')),
      getDocs(query(collection(db, 'animes'), limit(200))),
    ]);

    let totalEpisodes = 0;
    const epCounts = await Promise.all(
      animesSnap.docs.map((a) => getCountFromServer(collection(db, 'animes', a.id, 'episodes')))
    );
    epCounts.forEach((c) => {
      totalEpisodes += c.data().count;
    });

    return {
      totalAnimes: animesCountSnap.data().count,
      totalEpisodes,
      totalUsers: usersCountSnap.data().count,
      totalComments: commentsCountSnap.data().count,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admin_overview');
  }
}

export async function fetchAllUsersAdmin(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const q = query(
      collection(db, path),
      orderBy('createdAt', 'desc'),
      orderBy(documentId()),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllCommentsAdmin(): Promise<CommentItem[]> {
  const path = 'comments';
  try {
    const q = query(
      collection(db, path),
      orderBy('createdAt', 'desc'),
      orderBy(documentId()),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CommentItem, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
