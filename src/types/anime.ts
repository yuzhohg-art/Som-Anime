export const MASTER_ADMIN_EMAIL = 'akai905149657@gmail.com';

export type AnimeStatus = 'Socda' | 'Dhammaaday' | 'Wali lama baahin';
export type AnimeType = 'Musalsal' | 'Filim' | 'OVA';
export type ContentLevel = 'Majiro' | 'Yar' | 'Dhexdhexaad' | 'Badan';
export type WatchlistStatus = 'Daawanaya' | 'Dhameystay' | 'Qorsheynaya' | 'Joojiyay' | 'None';

export const ANIME_STATUSES: AnimeStatus[] = ['Socda', 'Dhammaaday', 'Wali lama baahin'];
export const ANIME_TYPES: AnimeType[] = ['Musalsal', 'Filim', 'OVA'];
export const MAIN_CATEGORIES = ['Hindi Films', 'American films', 'Taxane', 'Cartoon'] as const;
export type MainCategory = (typeof MAIN_CATEGORIES)[number];
export const CONTENT_LEVELS: ContentLevel[] = ['Majiro', 'Yar', 'Dhexdhexaad', 'Badan'];
export const WATCHLIST_STATUSES: Exclude<WatchlistStatus, 'None'>[] = [
  'Daawanaya',
  'Dhameystay',
  'Qorsheynaya',
  'Joojiyay',
];

export const SOMALI_GENRES: string[] = [
  'Ficil',
  'Tacabur',
  'Khayaali',
  'Majaajilo',
  'Riwaayad',
  'Jacayl',
  'Cabsi',
  'Qarsoodi',
  'Saynis Khayaali',
  'Ciyaaro',
  'Muusig',
  'Dagaal',
  'Iskuul',
  'Taariikh',
  'Nafsaani',
];

export const SOMALI_SEASONS: string[] = [
  'Jiilaalka',
  'Guga',
  'Xagaaga',
  'Dayrta',
];

export interface ContentRating {
  violence: ContentLevel;
  profanity: ContentLevel;
  inappropriate: ContentLevel;
  scary: ContentLevel;
  drugs: ContentLevel;
}

export interface Anime {
  id: string;
  title: string;
  englishTitle: string;
  posterUrl: string;
  synopsis: string;
  status: AnimeStatus;
  type: AnimeType;
  season: string;
  year: number;
  episodeCount: number;
  latestEpisodeNumber: number;
  latestEpisodeSuffix: string;
  ageRating: string;
  genres: string[];
  source: string;
  duration: string;
  startDate: string;
  endDate: string;
  studio: string;
  malScore: number;
  malVotes: number;
  trailerUrl: string;
  contentRating: ContentRating;
  ratingSum: number;
  ratingCount: number;
  averageRating: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ServerQuality {
  label: string;
  url: string;
}

export interface VideoServer {
  id: string;
  name: string;
  type: 'direct' | 'embed';
  url: string;
  qualities?: ServerQuality[];
  downloadUrl?: string;
  status: 'active' | 'backup';
}

export type SubtitleLang = 'so' | 'en' | 'ar';

export interface SubtitleTrack {
  label: string;
  content?: string;
  url?: string;
}

export type EpisodeSubtitles = Partial<Record<SubtitleLang, SubtitleTrack>>;

export const SUBTITLE_LANGUAGES: { code: SubtitleLang; label: string }[] = [
  { code: 'so', label: 'Soomaali' },
  { code: 'en', label: 'English' },
  { code: 'ar', label: 'Carabi (العربية)' },
];

export interface Episode {
  id: string;
  animeId: string;
  episodeNumber: number;
  suffix: string;
  servers: VideoServer[];
  subtitles?: EpisodeSubtitles;
  ratingSum: number;
  ratingCount: number;
  averageRating: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CommentItem {
  id: string;
  animeId: string;
  episodeId: string;
  episodeNumber: number;
  userId: string;
  authorName: string;
  text: string;
  createdAt?: unknown;
}

export interface WatchlistEntry {
  userId: string;
  animeId: string;
  animeTitle: string;
  animePosterUrl: string;
  animeStatus: string;
  animeAverageRating: number;
  status: WatchlistStatus;
  isFavorite: boolean;
  updatedAt?: unknown;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: 'admin' | 'user';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AppView =
  | { name: 'home' }
  | { name: 'search'; initialGenre?: string }
  | { name: 'watchlist' }
  | { name: 'login' }
  | { name: 'signup' }
  | { name: 'anime'; animeId: string; tab?: 'details' | 'episodes' }
  | { name: 'comments'; animeId: string; episodeId?: string; episodeNumber?: number }
  | { name: 'episode'; animeId: string; episodeId: string }
  | { name: 'player'; animeId: string; episodeId: string; serverId: string }
  | { name: 'admin' }
  | { name: 'adminNewAnime' }
  | { name: 'adminNewMovie' }
  | { name: 'adminEditAnime'; animeId: string }
  | { name: 'adminAnimeEpisodes'; animeId: string };

export const FIELD_LIMITS = {
  TITLE_MAX: 200,
  POSTER_MAX: 200000,
  SYNOPSIS_MAX: 4000,
  SEASON_MAX: 60,
  SUFFIX_MAX: 100,
  AGE_RATING_MAX: 20,
  GENRES_MAX: 15,
  SOURCE_MAX: 80,
  DURATION_MAX: 60,
  DATE_MAX: 40,
  STUDIO_MAX: 120,
  TRAILER_MAX: 500,
  COMMENT_MAX: 1000,
  DISPLAY_NAME_MAX: 100,
  SERVER_URL_MAX: 1000,
  SERVERS_MAX: 20,
  SUBTITLE_CONTENT_MAX: 300000,
  SUBTITLE_URL_MAX: 1000,
} as const;
