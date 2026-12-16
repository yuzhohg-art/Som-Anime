import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  Bookmark,
  Check,
  Eye,
  EyeOff,
  Film,
  Filter,
  Heart,
  MessageSquare,
  MoreVertical,
  Play,
  Plus,
  Share2,
  Shield,
  Star,
  X,
} from 'lucide-react';
import { SafePosterImage } from '../components/SafePosterImage';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import {
  fetchAnimeById,
  fetchEpisodes,
  fetchUserAnimeRating,
  fetchWatchedEpisodes,
  fetchWatchlistEntry,
  getLocalWatchedMap,
  submitAnimeRating,
  toggleLocalWatched,
  toggleUserWatchedEpisode,
  upsertWatchlistEntry,
} from '../lib/firestoreService';
import {
  Anime,
  AppView,
  ContentLevel,
  Episode,
  WATCHLIST_STATUSES,
  WatchlistEntry,
  WatchlistStatus,
} from '../types/anime';

interface AnimeDetailsPageProps {
  animeId: string;
  initialTab?: 'details' | 'episodes';
  onBack: () => void;
  onNavigate: (view: AppView) => void;
  onRequireAuth: () => void;
  onAnimeUpdated: () => void;
}

function getContentBarColor(level: ContentLevel): string {
  switch (level) {
    case 'Majiro':
      return 'bg-[#22C55E]';
    case 'Yar':
      return 'bg-[#EAB308]';
    case 'Dhexdhexaad':
      return 'bg-[#F59E0B]';
    case 'Badan':
      return 'bg-[#EF4444]';
    default:
      return 'bg-[#22C55E]';
  }
}

function toYouTubeEmbedUrl(url: string): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (u.hostname.includes('youtube.com')) {
      const v = u.searchParams.get('v');
      if (v) return `https://www.youtube.com/embed/${v}`;
      if (u.pathname.startsWith('/embed/')) return url;
    }
    if (u.hostname.includes('youtu.be')) {
      const id = u.pathname.replace('/', '');
      if (id) return `https://www.youtube.com/embed/${id}`;
    }
  } catch {
    return null;
  }
  return null;
}

export const AnimeDetailsPage: React.FC<AnimeDetailsPageProps> = ({
  animeId,
  initialTab = 'details',
  onBack,
  onNavigate,
  onRequireAuth,
  onAnimeUpdated,
}) => {
  const { user, isAdmin, isVerified } = useAuth();
  const { showToast } = useToast();

  const [anime, setAnime] = useState<Anime | null>(null);
  const [episodes, setEpisodes] = useState<Episode[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'details' | 'episodes'>(initialTab);

  // User states
  const [watchlistEntry, setWatchlistEntry] = useState<WatchlistEntry | null>(null);
  const [userRating, setUserRating] = useState<number | null>(null);
  const [watchedMap, setWatchedMap] = useState<Record<string, boolean>>({});

  // Episode list controls
  const [epSortOrder, setEpSortOrder] = useState<'desc' | 'asc'>('desc');
  const [epWatchFilter, setEpWatchFilter] = useState<'all' | 'watched' | 'unwatched'>('all');

  // Modals
  const [menuOpen, setMenuOpen] = useState(false);
  const [rateModalOpen, setRateModalOpen] = useState(false);
  const [pendingScore, setPendingScore] = useState<number>(8);
  const [submittingRating, setSubmittingRating] = useState(false);
  const [watchlistModalOpen, setWatchlistModalOpen] = useState(false);
  const [trailerPlaying, setTrailerPlaying] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [a, eps] = await Promise.all([fetchAnimeById(animeId), fetchEpisodes(animeId)]);
      setAnime(a);
      setEpisodes(eps);

      const localWatched = getLocalWatchedMap();
      if (user && isVerified) {
        const [wl, myRating, remoteWatched] = await Promise.all([
          fetchWatchlistEntry(user.uid, animeId),
          fetchUserAnimeRating(animeId, user.uid),
          fetchWatchedEpisodes(user.uid, animeId),
        ]);
        setWatchlistEntry(wl);
        setUserRating(myRating);
        if (myRating) setPendingScore(myRating);
        setWatchedMap({ ...localWatched, ...remoteWatched });
      } else {
        setWatchlistEntry(null);
        setUserRating(null);
        setWatchedMap(localWatched);
      }
    } catch {
      showToast('Khalad ayaa dhacay soo dejinta xogta anime-ga.', 'error');
    } finally {
      setLoading(false);
    }
  }, [animeId, user, isVerified, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const sortedFilteredEpisodes = useMemo(() => {
    const filtered = episodes.filter((ep) => {
      const isWatched = Boolean(watchedMap[`${animeId}_${ep.id}`]);
      if (epWatchFilter === 'watched') return isWatched;
      if (epWatchFilter === 'unwatched') return !isWatched;
      return true;
    });
    return [...filtered].sort((a, b) =>
      epSortOrder === 'desc'
        ? b.episodeNumber - a.episodeNumber
        : a.episodeNumber - b.episodeNumber
    );
  }, [episodes, watchedMap, animeId, epWatchFilter, epSortOrder]);

  const handleToggleFavorite = async () => {
    if (!anime) return;
    if (!user || !isVerified) {
      onRequireAuth();
      return;
    }
    const nextFav = !watchlistEntry?.isFavorite;
    const currentStatus: WatchlistStatus = watchlistEntry?.status || 'None';
    try {
      await upsertWatchlistEntry({
        userId: user.uid,
        anime,
        status: currentStatus,
        isFavorite: nextFav,
      });
      setWatchlistEntry((prev) => ({
        userId: user.uid,
        animeId: anime.id,
        animeTitle: anime.title,
        animePosterUrl: anime.posterUrl,
        animeStatus: anime.status,
        animeAverageRating: anime.averageRating,
        status: currentStatus,
        isFavorite: nextFav,
        updatedAt: prev?.updatedAt,
      }));
      showToast(
        nextFav ? 'Waxaa lagu daray kuwa aad jeceshahay!' : 'Waad ka saartay kuwa aad jeceshahay.',
        'success'
      );
    } catch {
      showToast('Khalad ayaa dhacay keydinta.', 'error');
    }
  };

  const handleSelectWatchlistStatus = async (status: WatchlistStatus) => {
    if (!anime || !user || !isVerified) {
      onRequireAuth();
      return;
    }
    try {
      const nextFav = watchlistEntry?.isFavorite || false;
      await upsertWatchlistEntry({
        userId: user.uid,
        anime,
        status,
        isFavorite: nextFav,
      });
      if (status === 'None' && !nextFav) {
        setWatchlistEntry(null);
      } else {
        setWatchlistEntry({
          userId: user.uid,
          animeId: anime.id,
          animeTitle: anime.title,
          animePosterUrl: anime.posterUrl,
          animeStatus: anime.status,
          animeAverageRating: anime.averageRating,
          status,
          isFavorite: nextFav,
        });
      }
      setWatchlistModalOpen(false);
      showToast('Si guul leh ayaa loo keydiyay!', 'success');
    } catch {
      showToast('Khalad ayaa dhacay keydinta liiskaaga.', 'error');
    }
  };

  const handleRateSubmit = async () => {
    if (!anime || !user || !isVerified) {
      onRequireAuth();
      return;
    }
    setSubmittingRating(true);
    try {
      const res = await submitAnimeRating(anime.id, user.uid, pendingScore);
      setAnime((prev) =>
        prev
          ? {
              ...prev,
              averageRating: res.averageRating,
              ratingCount: res.ratingCount,
            }
          : prev
      );
      setUserRating(pendingScore);
      setRateModalOpen(false);
      onAnimeUpdated();
      showToast('Mahadsanid! Qiimeyntaada waa la keydiyay.', 'success');
    } catch {
      showToast('Khalad ayaa dhacay dirista qiimeynta.', 'error');
    } finally {
      setSubmittingRating(false);
    }
  };

  const handleToggleWatched = async (ep: Episode, e: React.MouseEvent) => {
    e.stopPropagation();
    const key = `${animeId}_${ep.id}`;
    const nextVal = toggleLocalWatched(animeId, ep.id);
    setWatchedMap((prev) => ({ ...prev, [key]: nextVal }));

    if (user && isVerified) {
      try {
        await toggleUserWatchedEpisode(user.uid, animeId, ep.id, nextVal);
      } catch {
        // local state already updated
      }
    }
  };

  const handleShare = async () => {
    setMenuOpen(false);
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast('Xiriiriyaha waa la koobiyeeyay!', 'success');
    } catch {
      showToast('La wadaagida diyaar ma aha.', 'info');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#141B24]">
        <header className="h-14 bg-[#1F2A38] border-b border-white/10 px-3 flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-white"
            aria-label="Dib u noqo"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="h-4 w-48 bg-[#232F3E] rounded animate-pulse" />
        </header>
        <div className="max-w-4xl mx-auto p-4 space-y-4 animate-pulse">
          <div className="flex gap-4">
            <div className="w-28 aspect-[2/3] bg-[#1F2A38] rounded-md" />
            <div className="flex-1 space-y-2 py-2">
              <div className="h-5 bg-[#1F2A38] rounded w-3/4" />
              <div className="h-4 bg-[#1F2A38] rounded w-1/3" />
              <div className="h-4 bg-[#1F2A38] rounded w-1/2" />
            </div>
          </div>
          <div className="h-40 bg-[#1F2A38] rounded-xl" />
        </div>
      </div>
    );
  }

  if (!anime) {
    return (
      <div className="min-h-screen bg-[#141B24] flex flex-col items-center justify-center p-6 text-center space-y-4">
        <Film className="w-12 h-12 text-[#94A3B8]" />
        <h2 className="text-lg font-bold text-white">Anime-gan lama helin</h2>
        <button
          type="button"
          onClick={onBack}
          className="px-5 py-2.5 rounded-lg bg-[#0091EA] text-white text-sm font-semibold"
        >
          Ku noqo bogga hore
        </button>
      </div>
    );
  }

  const contentRows: { label: string; level: ContentLevel }[] = [
    { label: 'Rabshad iyo Dhiig', level: anime.contentRating?.violence || 'Majiro' },
    { label: 'Hadallo Xun', level: anime.contentRating?.profanity || 'Majiro' },
    { label: 'Muuqaallo aan Habboonayn', level: anime.contentRating?.inappropriate || 'Majiro' },
    { label: 'Muuqaallo Cabsi ama Naxdin leh', level: anime.contentRating?.scary || 'Majiro' },
    { label: 'Maandooriye, Khamri iyo Sigaar', level: anime.contentRating?.drugs || 'Majiro' },
  ];

  const ytEmbed = toYouTubeEmbedUrl(anime.trailerUrl);
  const hasWatchlistStatus = watchlistEntry && watchlistEntry.status !== 'None';

  return (
    <div className="min-h-screen bg-[#141B24] flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-[#1F2A38] border-b border-white/10">
        <div className="h-14 px-2 sm:px-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-white hover:bg-white/5 shrink-0"
              aria-label="Dib u noqo"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h1 className="text-base sm:text-lg font-bold text-white truncate">{anime.title}</h1>
          </div>

          <div className="flex items-center gap-0.5 shrink-0 relative">
            {activeTab === 'episodes' && (
              <>
                <button
                  type="button"
                  onClick={() => setEpSortOrder((p) => (p === 'desc' ? 'asc' : 'desc'))}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-white/90 hover:bg-white/5"
                  aria-label="Kala saar xalqadaha"
                  title={epSortOrder === 'desc' ? 'Ugu Cusub' : 'Ugu Horeysay'}
                >
                  <ArrowUpDown className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setEpWatchFilter((p) =>
                      p === 'all' ? 'unwatched' : p === 'unwatched' ? 'watched' : 'all'
                    )
                  }
                  className={`min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg transition-colors ${
                    epWatchFilter !== 'all' ? 'text-[#0091EA]' : 'text-white/90 hover:bg-white/5'
                  }`}
                  aria-label="Shaandhee xalqadaha la daawaday"
                  title={
                    epWatchFilter === 'all'
                      ? 'Dhammaan'
                      : epWatchFilter === 'unwatched'
                      ? 'Aan la daawan'
                      : 'La daawaday'
                  }
                >
                  <Filter className="w-5 h-5" />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() =>
                onNavigate({
                  name: 'comments',
                  animeId: anime.id,
                  episodeId: '',
                  episodeNumber: 0,
                })
              }
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-white/90 hover:bg-white/5"
              aria-label="Faallooyinka anime-ga"
            >
              <MessageSquare className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={handleToggleFavorite}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-white/90 hover:bg-white/5"
              aria-label="Ku dar kuwa aad jeceshahay"
            >
              <Heart
                className={`w-5 h-5 transition-colors ${
                  watchlistEntry?.isFavorite ? 'fill-[#EF4444] text-[#EF4444]' : 'text-white/90'
                }`}
              />
            </button>

            <button
              type="button"
              onClick={() => setMenuOpen((p) => !p)}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-white/90 hover:bg-white/5"
              aria-label="Ikhtiyaaro dheeraad ah"
            >
              <MoreVertical className="w-5 h-5" />
            </button>

            {menuOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
                <div className="absolute right-1 top-12 z-50 w-52 bg-[#232F3E] border border-white/10 rounded-xl shadow-2xl py-1.5">
                  <button
                    type="button"
                    onClick={handleShare}
                    className="w-full px-4 py-2.5 text-left text-sm text-white hover:bg-white/5 flex items-center gap-2.5"
                  >
                    <Share2 className="w-4 h-4 text-[#94A3B8]" />
                    La wadaag
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onNavigate({ name: 'adminEditAnime', animeId: anime.id });
                      }}
                      className="w-full px-4 py-2.5 text-left text-sm text-[#0091EA] hover:bg-white/5 flex items-center gap-2.5 font-medium"
                    >
                      <Shield className="w-4 h-4" />
                      Wax ka beddel (Maamul)
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        {/* STRICTLY TWO TABS: Faahfaahinta & Xalqadaha */}
        <div className="grid grid-cols-2 max-w-4xl mx-auto">
          <button
            type="button"
            onClick={() => setActiveTab('details')}
            className={`relative min-h-[46px] text-sm font-semibold transition-colors ${
              activeTab === 'details' ? 'text-white' : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            Faahfaahinta
            {activeTab === 'details' && (
              <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-24 h-0.5 bg-[#0091EA] rounded-full" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('episodes')}
            className={`relative min-h-[46px] text-sm font-semibold transition-colors ${
              activeTab === 'episodes' ? 'text-white' : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            Xalqadaha
            {activeTab === 'episodes' && (
              <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-24 h-0.5 bg-[#0091EA] rounded-full" />
            )}
          </button>
        </div>
      </header>

      {/* Tab Content */}
      <main className="flex-1 w-full max-w-4xl mx-auto pb-10">
        {activeTab === 'details' ? (
          <div className="p-4 space-y-4">
            {/* Top Header */}
            <div className="flex gap-4 items-start">
              <div className="w-28 sm:w-36 aspect-[2/3] rounded-md overflow-hidden bg-[#1F2A38] shrink-0 shadow-lg">
                <SafePosterImage
                  src={anime.posterUrl}
                  alt={anime.title}
                  iconClassName="w-8 h-8 opacity-70"
                />
              </div>

              <div className="flex-1 min-w-0 space-y-1.5 pt-1">
                <h2 className="text-base sm:text-xl font-bold text-white leading-snug">
                  {anime.title}
                </h2>
                <p className="text-xs sm:text-sm text-[#94A3B8]">{anime.status}</p>
                <p className="text-xs sm:text-sm text-[#94A3B8]">
                  {[anime.season, anime.year].filter(Boolean).join(' ')}
                </p>
                <p className="text-xs sm:text-sm text-[#94A3B8]">
                  {[
                    anime.type,
                    anime.episodeCount > 0 ? `${anime.episodeCount} Xalqadood` : `${episodes.length} Xalqadood`,
                    anime.ageRating || '13+',
                  ]
                    .filter(Boolean)
                    .join(' | ')}
                </p>
              </div>
            </div>

            {anime.type === 'Filim' && episodes.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  onNavigate({
                    name: 'episode',
                    animeId: anime.id,
                    episodeId: episodes[0].id,
                  })
                }
                className="w-full min-h-[48px] rounded-xl bg-[#0091EA] hover:bg-[#1E88E5] text-white font-bold text-sm sm:text-base flex items-center justify-center gap-2 shadow-lg transition-colors"
              >
                <Play className="w-5 h-5 fill-white" />
                Daawo Filimka Hadda
                {episodes[0].suffix ? ` (${episodes[0].suffix})` : ''}
              </button>
            )}

            {/* Action & Score Row (4 Columns) */}
            <div className="grid grid-cols-4 gap-2 py-2 text-center">
              <div className="flex flex-col items-center justify-center space-y-1">
                <Star className="w-5 h-5 fill-[#FBC02D] text-[#FBC02D]" />
                <div className="text-sm font-bold text-white tabular-nums">
                  {anime.averageRating > 0 ? `${anime.averageRating.toFixed(2)}/10` : '0/10'}
                </div>
                <div className="text-[11px] text-[#94A3B8] tabular-nums">{anime.ratingCount || 0}</div>
              </div>

              <div className="flex flex-col items-center justify-center space-y-1">
                <span className="px-1.5 py-0.5 rounded bg-[#2E51A2] text-white text-[10px] font-bold tracking-tight">
                  MAL
                </span>
                <div className="text-sm font-bold text-white tabular-nums">
                  {anime.malScore > 0 ? `${anime.malScore.toFixed(2)}/10` : 'N/A'}
                </div>
                <div className="text-[11px] text-[#94A3B8] tabular-nums">
                  {anime.malVotes > 0 ? anime.malVotes.toLocaleString() : '—'}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (!user || !isVerified) {
                    onRequireAuth();
                    return;
                  }
                  setRateModalOpen(true);
                }}
                className="flex flex-col items-center justify-center space-y-1 min-h-[48px] rounded-lg hover:bg-[#1F2A38] transition-colors p-1"
              >
                <Star
                  className={`w-5 h-5 ${
                    userRating ? 'fill-[#0091EA] text-[#0091EA]' : 'text-[#94A3B8]'
                  }`}
                />
                <span className="text-xs font-medium text-white/90 leading-tight">
                  {userRating ? `Qiimeyntaada (${userRating})` : 'Qiimeyn ku dar'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!user || !isVerified) {
                    onRequireAuth();
                    return;
                  }
                  setWatchlistModalOpen(true);
                }}
                className="flex flex-col items-center justify-center space-y-1 min-h-[48px] rounded-lg hover:bg-[#1F2A38] transition-colors p-1"
              >
                {hasWatchlistStatus ? (
                  <Check className="w-5 h-5 text-[#0091EA]" />
                ) : (
                  <Plus className="w-5 h-5 text-[#94A3B8]" />
                )}
                <span className="text-xs font-medium text-white/90 leading-tight truncate max-w-full">
                  {hasWatchlistStatus ? watchlistEntry?.status : 'Liiskayga ku dar'}
                </span>
              </button>
            </div>

            {/* Synopsis & Metadata Card */}
            <section className="bg-[#1F2A38] rounded-xl p-4 sm:p-5 space-y-4">
              {anime.synopsis && (
                <p className="text-sm text-white/90 leading-relaxed whitespace-pre-line">
                  {anime.synopsis}
                </p>
              )}

              {anime.genres && anime.genres.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {anime.genres.map((genre) => (
                    <button
                      key={genre}
                      type="button"
                      onClick={() => onNavigate({ name: 'search', initialGenre: genre })}
                      className="px-3 py-1 rounded-md bg-[#232F3E] hover:bg-[#0091EA] text-xs font-medium text-white/90 border border-white/10 transition-colors"
                    >
                      {genre}
                    </button>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-2 gap-x-4 gap-y-4 pt-2 border-t border-white/10 text-sm">
                <div>
                  <div className="text-xs text-[#94A3B8]">Isha</div>
                  <div className="text-white font-medium mt-0.5">{anime.source || '—'}</div>
                </div>
                <div>
                  <div className="text-xs text-[#94A3B8]">Muddada Xalqadda</div>
                  <div className="text-white font-medium mt-0.5">{anime.duration || '—'}</div>
                </div>
                <div>
                  <div className="text-xs text-[#94A3B8]">La baahiyay laga bilaabo</div>
                  <div className="text-white font-medium mt-0.5 tabular-nums">
                    {anime.startDate || '—'}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#94A3B8]">Ilaa</div>
                  <div className="text-white font-medium mt-0.5 tabular-nums">
                    {anime.endDate || '—'}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#94A3B8]">Istuudiyaha</div>
                  <div className="text-white font-medium mt-0.5">{anime.studio || '—'}</div>
                </div>
                <div>
                  <div className="text-xs text-[#94A3B8]">Magaca Ingiriiska</div>
                  <div className="text-white font-medium mt-0.5 break-words">
                    {anime.englishTitle || '—'}
                  </div>
                </div>
              </div>
            </section>

            {/* Content Classification Card (Qiimeynta Nuxurka) */}
            <section className="bg-[#1F2A38] rounded-xl p-4 sm:p-5 space-y-3">
              <h3 className="text-sm sm:text-base font-bold text-white">Qiimeynta Nuxurka</h3>
              <div className="space-y-2.5">
                {contentRows.map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center justify-between gap-3 py-1"
                  >
                    <span className="text-xs sm:text-sm text-white/90">{row.label}</span>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="text-xs text-[#94A3B8] font-medium">{row.level}</span>
                      <span
                        className={`w-2 h-5 rounded-xs ${getContentBarColor(row.level)}`}
                        aria-hidden="true"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Trailer Card */}
            {anime.trailerUrl && (
              <section className="space-y-2.5">
                <h3 className="text-sm sm:text-base font-bold text-white px-1">
                  Muuqaalka Horudhaca
                </h3>
                <div className="bg-[#1F2A38] rounded-xl overflow-hidden aspect-video relative">
                  {ytEmbed ? (
                    trailerPlaying ? (
                      <iframe
                        src={`${ytEmbed}?autoplay=1`}
                        title={`${anime.title} Trailer`}
                        className="w-full h-full border-0"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => setTrailerPlaying(true)}
                        className="w-full h-full relative flex items-center justify-center group bg-[#141B24]"
                      >
                        {anime.posterUrl && (
                          <SafePosterImage
                            src={anime.posterUrl}
                            alt={anime.title}
                            className="w-full h-full object-cover opacity-50 group-hover:opacity-60 transition-opacity"
                          />
                        )}
                        <div className="absolute inset-0 flex items-center justify-center">
                          <div className="w-16 h-16 rounded-full bg-black/70 border border-white/20 flex items-center justify-center text-white group-hover:bg-[#0091EA] transition-colors">
                            <Play className="w-7 h-7 fill-white ml-0.5" />
                          </div>
                        </div>
                      </button>
                    )
                  ) : (
                    <video
                      src={anime.trailerUrl}
                      controls
                      className="w-full h-full bg-black"
                    />
                  )}
                </div>
              </section>
            )}
          </div>
        ) : (
          /* Tab 2: Xalqadaha (Episodes) */
          <div className="divide-y divide-white/5">
            {epWatchFilter !== 'all' && (
              <div className="px-4 py-2 bg-[#18212D] flex items-center justify-between text-xs text-[#94A3B8]">
                <span>
                  Shaandhada: {epWatchFilter === 'watched' ? 'Xalqadaha la daawaday' : 'Xalqadaha aan la daawan'}
                </span>
                <button
                  type="button"
                  onClick={() => setEpWatchFilter('all')}
                  className="text-[#0091EA] font-medium"
                >
                  Tus dhammaan
                </button>
              </div>
            )}

            {sortedFilteredEpisodes.length === 0 ? (
              <div className="py-16 px-4 text-center space-y-2">
                <Film className="w-9 h-9 text-[#94A3B8]/50 mx-auto" />
                <p className="text-sm font-semibold text-white">
                  {episodes.length === 0
                    ? 'Wali wax xalqado ah laguma darin anime-gan.'
                    : 'Xalqadaha aad raadinayso lama helin.'}
                </p>
              </div>
            ) : (
              sortedFilteredEpisodes.map((ep) => {
                const isWatched = Boolean(watchedMap[`${animeId}_${ep.id}`]);
                const epLabel = ep.suffix
                  ? `Xalqadda : ${ep.episodeNumber} ${ep.suffix}`
                  : `Xalqadda : ${ep.episodeNumber}`;

                return (
                  <div
                    key={ep.id}
                    onClick={() =>
                      onNavigate({ name: 'episode', animeId: anime.id, episodeId: ep.id })
                    }
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        onNavigate({ name: 'episode', animeId: anime.id, episodeId: ep.id });
                      }
                    }}
                    className="w-full min-h-[56px] px-4 py-2 flex items-center justify-between gap-3 hover:bg-[#1F2A38] transition-colors cursor-pointer"
                  >
                    <span
                      className={`text-sm font-medium truncate ${
                        isWatched ? 'text-[#94A3B8]' : 'text-white'
                      }`}
                    >
                      {epLabel}
                    </span>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => handleToggleWatched(ep, e)}
                        className={`min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg transition-colors ${
                          isWatched
                            ? 'text-[#0091EA] bg-[#0091EA]/10'
                            : 'text-[#94A3B8] hover:text-white hover:bg-white/5'
                        }`}
                        aria-label={isWatched ? 'Ka saar la daawaday' : 'U calaamadee la daawaday'}
                      >
                        {isWatched ? <Eye className="w-5 h-5" /> : <EyeOff className="w-5 h-5" />}
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onNavigate({
                            name: 'comments',
                            animeId: anime.id,
                            episodeId: ep.id,
                            episodeNumber: ep.episodeNumber,
                          });
                        }}
                        className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/5 transition-colors"
                        aria-label="Faallooyinka xalqadda"
                      >
                        <MessageSquare className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </main>

      {/* Rating Modal (1-10) */}
      {rateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-sm bg-[#1F2A38] border border-white/10 rounded-xl overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-4 py-3.5 bg-[#232F3E] border-b border-white/10">
              <h3 className="text-base font-bold text-white">Qiimeyn ku dar</h3>
              <button
                type="button"
                onClick={() => setRateModalOpen(false)}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center text-[#94A3B8] hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-5 text-center">
              <div className="inline-flex items-center gap-2 text-2xl font-bold text-[#FBC02D] tabular-nums">
                <Star className="w-6 h-6 fill-[#FBC02D]" />
                <span>{pendingScore} / 10</span>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setPendingScore(num)}
                    className={`min-h-[42px] rounded-lg text-sm font-bold tabular-nums transition-colors ${
                      pendingScore === num
                        ? 'bg-[#0091EA] text-white'
                        : 'bg-[#141B24] text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    {num}
                  </button>
                ))}
              </div>
              <button
                type="button"
                disabled={submittingRating}
                onClick={handleRateSubmit}
                className="w-full min-h-[44px] rounded-lg bg-[#0091EA] hover:bg-[#1E88E5] text-white text-sm font-semibold disabled:opacity-60"
              >
                {submittingRating ? 'Keydinayaa...' : 'Keydi Qiimeynta'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Watchlist Status Modal */}
      {watchlistModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 p-0 sm:p-4">
          <div className="w-full sm:max-w-sm bg-[#1F2A38] border border-white/10 rounded-t-2xl sm:rounded-xl overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-4 py-3.5 bg-[#232F3E] border-b border-white/10">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Bookmark className="w-4 h-4 text-[#0091EA]" />
                Liiskayga ku dar
              </h3>
              <button
                type="button"
                onClick={() => setWatchlistModalOpen(false)}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center text-[#94A3B8] hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-3 space-y-1.5">
              {WATCHLIST_STATUSES.map((st) => {
                const active = watchlistEntry?.status === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => handleSelectWatchlistStatus(st)}
                    className={`w-full min-h-[46px] px-4 rounded-lg flex items-center justify-between text-sm font-medium transition-colors ${
                      active
                        ? 'bg-[#0091EA] text-white'
                        : 'bg-[#141B24] text-white/90 hover:bg-[#232F3E]'
                    }`}
                  >
                    <span>{st}</span>
                    {active && <Check className="w-4 h-4" />}
                  </button>
                );
              })}
              {hasWatchlistStatus && (
                <button
                  type="button"
                  onClick={() => handleSelectWatchlistStatus('None')}
                  className="w-full min-h-[44px] px-4 rounded-lg text-sm font-medium text-[#FCA5A5] hover:bg-[#EF4444]/15 transition-colors"
                >
                  Ka saar liiska
                </button>
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
