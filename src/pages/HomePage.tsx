import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Clapperboard,
  Film,
  Info,
  LayoutGrid,
  LayoutList,
  Menu,
  Play,
  Search,
  Shield,
  Star,
  X,
} from 'lucide-react';
import { AnimePosterCard } from '../components/AnimePosterCard';
import { SafePosterImage } from '../components/SafePosterImage';
import { useAuth } from '../contexts/AuthContext';
import { getAllWatchProgress, removeWatchProgress, WatchProgressEntry } from '../lib/watchProgress';
import { Anime, AppView, MAIN_CATEGORIES, MainCategory } from '../types/anime';

interface HomePageProps {
  animes: Anime[];
  loading: boolean;
  onOpenMenu: () => void;
  onNavigate: (view: AppView) => void;
  onOpenAuth: () => void;
}

function formatResumeTime(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '00:00';
  const total = Math.floor(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
    : `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const HomePage: React.FC<HomePageProps> = ({
  animes,
  loading,
  onOpenMenu,
  onNavigate,
  onOpenAuth,
}) => {
  const { user, isAdmin } = useAuth();
  const [layout, setLayout] = useState<'grid' | 'list'>('grid');
  const [quickFilter, setQuickFilter] = useState<MainCategory | null>(null);
  const [sortMode, setSortMode] = useState<'newest' | 'rating'>('newest');
  const [infoOpen, setInfoOpen] = useState(false);
  const [continueList, setContinueList] = useState<WatchProgressEntry[]>([]);

  useEffect(() => {
    setContinueList(getAllWatchProgress());
  }, [animes.length]);

  const featured = useMemo(() => {
    if (animes.length === 0) return null;
    const withSynopsis = animes.find((a) => a.posterUrl && (a.latestEpisodeNumber > 0 || a.type === 'Filim'));
    return withSynopsis || animes[0];
  }, [animes]);

  const filteredAnimes = useMemo(() => {
    let list = animes;
    if (quickFilter === 'Hindi Films') {
      list = animes.filter(
        (a) => a.source === 'Hindi Films' || a.genres?.includes('Hindi Films')
      );
    } else if (quickFilter === 'American films') {
      list = animes.filter(
        (a) => a.source === 'American films' || a.genres?.includes('American films')
      );
    } else if (quickFilter === 'Taxane') {
      list = animes.filter(
        (a) =>
          a.source === 'Taxane' ||
          a.genres?.includes('Taxane') ||
          (a.type === 'Musalsal' &&
            a.source !== 'Cartoon' &&
            a.source !== 'Hindi Films' &&
            a.source !== 'American films')
      );
    } else if (quickFilter === 'Cartoon') {
      list = animes.filter(
        (a) => a.source === 'Cartoon' || a.genres?.includes('Cartoon') || a.type === 'OVA'
      );
    }

    if (sortMode === 'rating') {
      return [...list].sort((a, b) => (b.averageRating || 0) - (a.averageRating || 0));
    }
    return list;
  }, [animes, quickFilter, sortMode]);

  return (
    <div className="min-h-screen bg-[#141B24] flex flex-col">
      {/* Top App Bar */}
      <header className="sticky top-0 z-30 h-14 bg-[#1F2A38] border-b border-white/10 px-2 sm:px-4 flex items-center justify-between gap-2 shadow-sm">
        <div className="flex items-center gap-1 sm:gap-2 min-w-0">
          <button
            type="button"
            onClick={onOpenMenu}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-white hover:bg-white/5 transition-colors shrink-0"
            aria-label="Fur liiska"
          >
            <Menu className="w-5 h-5" />
          </button>
          <h1 className="text-sm sm:text-lg font-extrabold tracking-tight text-white truncate">
            KP MOVIES AND SERIES
          </h1>
        </div>

        <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate({ name: 'search' })}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-white/90 hover:bg-white/5 transition-colors"
            aria-label="Raadi"
          >
            <Search className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => setLayout((prev) => (prev === 'grid' ? 'list' : 'grid'))}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-white/90 hover:bg-white/5 transition-colors"
            aria-label="Beddel qaabka muujinta"
          >
            {layout === 'grid' ? (
              <LayoutList className="w-5 h-5" />
            ) : (
              <LayoutGrid className="w-5 h-5" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setInfoOpen(true)}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-[#0091EA] hover:bg-white/5 transition-colors"
            aria-label="Macluumaadka KP MOVIES AND SERIES"
          >
            <Info className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Quick Filter Chips + Sort Row */}
      <div className="bg-[#18212D] border-b border-white/5 px-3 sm:px-5 py-2.5">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {MAIN_CATEGORIES.map((category) => {
              const active = quickFilter === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setQuickFilter((prev) => (prev === category ? null : category))}
                  className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[#0091EA] text-white shadow-sm'
                      : 'bg-[#1F2A38] text-[#94A3B8] hover:text-white hover:bg-[#232F3E] border border-white/5'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setSortMode((p) => (p === 'newest' ? 'rating' : 'newest'))}
            className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#1F2A38] hover:bg-[#232F3E] border border-white/10 text-xs font-medium text-white/90"
            title="Kala saar"
          >
            <ArrowUpDown className="w-3.5 h-3.5 text-[#0091EA]" />
            <span className="hidden sm:inline">
              {sortMode === 'newest' ? 'Ugu Cusub' : 'Qiimeynta'}
            </span>
          </button>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-5 py-4 space-y-6">
        {/* Hero Featured Banner */}
        {!loading && featured && quickFilter === null && (
          <section className="relative rounded-2xl overflow-hidden bg-[#1F2A38] border border-white/10 shadow-xl">
            {featured.posterUrl && (
              <img
                src={featured.posterUrl}
                alt=""
                aria-hidden="true"
                className="absolute inset-0 w-full h-full object-cover opacity-25 blur-md scale-110 pointer-events-none"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-r from-[#141B24]/95 via-[#141B24]/80 to-[#141B24]/60 pointer-events-none" />

            <div className="relative z-10 p-4 sm:p-6 flex items-center gap-4 sm:gap-6">
              <button
                type="button"
                onClick={() => onNavigate({ name: 'anime', animeId: featured.id })}
                className="w-24 sm:w-32 aspect-[2/3] rounded-xl overflow-hidden bg-[#141B24] border border-white/15 shadow-2xl shrink-0"
              >
                <SafePosterImage
                  src={featured.posterUrl}
                  alt={featured.title}
                  lazy={false}
                />
              </button>

              <div className="min-w-0 flex-1 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                  <span className="px-2 py-0.5 rounded bg-[#0091EA]/20 text-[#0091EA] border border-[#0091EA]/30">
                    {featured.type === 'Filim' ? 'Filim Dheer' : featured.type}
                  </span>
                  <span className="text-sky-400">{featured.status}</span>
                  {featured.year > 0 && <span className="text-[#94A3B8]">· {featured.year}</span>}
                  {featured.averageRating > 0 && (
                    <span className="inline-flex items-center gap-1 text-white tabular-nums">
                      <Star className="w-3 h-3 fill-[#FBC02D] text-[#FBC02D]" />
                      {featured.averageRating.toFixed(1)}
                    </span>
                  )}
                </div>

                <h2 className="text-lg sm:text-2xl font-extrabold text-white line-clamp-2 leading-tight">
                  {featured.title}
                </h2>

                {featured.synopsis && (
                  <p className="text-xs sm:text-sm text-[#CBD5E1] line-clamp-2 max-w-2xl leading-relaxed">
                    {featured.synopsis}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate({
                        name: 'anime',
                        animeId: featured.id,
                        tab: featured.type === 'Filim' ? 'details' : 'episodes',
                      })
                    }
                    className="min-h-[40px] px-4 py-2 rounded-lg bg-[#0091EA] hover:bg-[#1E88E5] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 shadow-md"
                  >
                    <Play className="w-4 h-4 fill-white" />
                    Daawo Hadda
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate({ name: 'anime', animeId: featured.id })}
                    className="min-h-[40px] px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 border border-white/10 text-white text-xs sm:text-sm font-semibold"
                  >
                    Faahfaahin
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Continue Watching Shelf */}
        {!loading && continueList.length > 0 && quickFilter === null && (
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                <Clapperboard className="w-4 h-4 text-[#0091EA]" />
                Sii Wad Daawashada
              </h2>
            </div>

            <div className="flex gap-3 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {continueList.map((item) => {
                const pct =
                  item.duration > 0
                    ? Math.min(100, Math.max(4, Math.round((item.currentTime / item.duration) * 100)))
                    : 15;
                return (
                  <div
                    key={`${item.animeId}_${item.episodeId}`}
                    className="relative w-44 sm:w-52 shrink-0 rounded-xl bg-[#1F2A38] border border-white/10 overflow-hidden group"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate({
                          name: 'player',
                          animeId: item.animeId,
                          episodeId: item.episodeId,
                          serverId: item.serverId,
                        })
                      }
                      className="w-full text-left flex items-center gap-2.5 p-2.5 hover:bg-[#232F3E] transition-colors"
                    >
                      <div className="relative w-12 aspect-[2/3] rounded-md overflow-hidden bg-[#141B24] shrink-0">
                        <SafePosterImage src={item.animePosterUrl} alt={item.animeTitle} />
                        <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                          <Play className="w-4 h-4 fill-white text-white" />
                        </div>
                      </div>
                      <div className="min-w-0 flex-1 space-y-1 pr-4">
                        <p className="text-xs font-bold text-white truncate">{item.animeTitle}</p>
                        <p className="text-[11px] text-[#94A3B8] truncate">
                          {item.animeType === 'Filim' ? 'Filim' : `Xalqadda ${item.episodeNumber}`}
                        </p>
                        <p className="text-[11px] font-mono text-[#0091EA]">
                          {formatResumeTime(item.currentTime)}
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        removeWatchProgress(item.animeId, item.episodeId);
                        setContinueList(getAllWatchProgress());
                      }}
                      className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full flex items-center justify-center text-[#94A3B8] hover:text-white hover:bg-black/40"
                      aria-label="Ka saar"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>

                    <div className="h-1 w-full bg-white/10">
                      <div className="h-full bg-[#0091EA]" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Catalog Grid / List */}
        {loading ? (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2.5 sm:gap-3.5">
            {Array.from({ length: 12 }).map((_, idx) => (
              <div key={idx} className="space-y-2 animate-pulse">
                <div className="aspect-[2/3] rounded-lg bg-[#1F2A38]" />
                <div className="h-3.5 bg-[#1F2A38] rounded w-4/5" />
                <div className="h-3 bg-[#1F2A38] rounded w-1/2" />
              </div>
            ))}
          </div>
        ) : animes.length === 0 ? (
          <div className="min-h-[64vh] flex items-center justify-center p-4">
            <div className="max-w-md w-full bg-[#1F2A38] border border-white/10 rounded-xl p-7 text-center space-y-4 shadow-xl">
              <div className="w-14 h-14 rounded-full bg-[#0091EA]/15 text-[#0091EA] flex items-center justify-center mx-auto">
                <Film className="w-7 h-7" />
              </div>
              <div className="space-y-2">
                <h2 className="text-lg font-bold text-white">Wali wax filim ama taxane ah laguma darin</h2>
                <p className="text-sm text-[#94A3B8] leading-relaxed">
                  Fadlan soo gal adigoo adeegsanaya akoonka Maamulka (Admin) si aad u soo geliso filimaan iyo taxanayaal cusub.
                </p>
              </div>

              {isAdmin ? (
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'admin' })}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#0091EA] hover:bg-[#1E88E5] text-white text-sm font-semibold transition-colors"
                >
                  <Shield className="w-4 h-4" />
                  Tag Maamulka (Dashboard)
                </button>
              ) : !user ? (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#0091EA] hover:bg-[#1E88E5] text-white text-sm font-semibold transition-colors"
                >
                  Soo Gal
                </button>
              ) : null}
            </div>
          </div>
        ) : filteredAnimes.length === 0 ? (
          <div className="min-h-[48vh] flex items-center justify-center p-4">
            <div className="max-w-sm w-full bg-[#1F2A38] border border-white/10 rounded-xl p-6 text-center space-y-3">
              <Film className="w-9 h-9 text-[#94A3B8]/60 mx-auto" />
              <p className="text-sm text-[#94A3B8]">
                Waxba lagama helin qaybta aad dooratay.
              </p>
              <button
                type="button"
                onClick={() => setQuickFilter(null)}
                className="px-4 py-2 rounded-lg bg-[#0091EA] hover:bg-[#1E88E5] text-white text-xs font-semibold"
              >
                Muuji Dhammaan
              </button>
            </div>
          </div>
        ) : layout === 'grid' ? (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2.5 sm:gap-3.5">
            {filteredAnimes.map((anime) => (
              <AnimePosterCard
                key={anime.id}
                anime={anime}
                layout="grid"
                onClick={() => onNavigate({ name: 'anime', animeId: anime.id })}
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {filteredAnimes.map((anime) => (
              <AnimePosterCard
                key={anime.id}
                anime={anime}
                layout="list"
                onClick={() => onNavigate({ name: 'anime', animeId: anime.id })}
              />
            ))}
          </div>
        )}
      </main>

      {/* Info Modal */}
      {infoOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-md bg-[#1F2A38] border border-white/10 rounded-xl overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-4 py-3.5 bg-[#232F3E] border-b border-white/10">
              <h3 className="text-base font-bold text-white">Ku saabsan KP MOVIES AND SERIES</h3>
              <button
                type="button"
                onClick={() => setInfoOpen(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center text-[#94A3B8] hover:text-white rounded-lg"
                aria-label="Xir"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-sm text-[#94A3B8] leading-relaxed">
              <p className="text-white font-semibold">
                Ku soo dhawoow KP MOVIES AND SERIES!
              </p>
              <p>
                KP MOVIES AND SERIES waa madal casri ah oo loogu talagalay daawashada filimada dhaadheer (ilaa 3.5GB+), musalsalada, iyo anime-ka ku qoran Af-Soomaali nadiif ah.
              </p>
              <p>
                Waxaad awooddaa inaad raadiso filimaan, ku darsato liiskaaga, qiimeyso xalqadaha, kana sii wadato daawashada halkii aad kaga tagtay.
              </p>
            </div>
            <div className="px-5 py-3 bg-[#18212D] border-t border-white/10 flex justify-end">
              <button
                type="button"
                onClick={() => setInfoOpen(false)}
                className="px-4 py-2 rounded-lg bg-[#0091EA] hover:bg-[#1E88E5] text-white text-sm font-semibold"
              >
                Fahmay
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
