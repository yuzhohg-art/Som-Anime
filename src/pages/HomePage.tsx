import React, { useMemo, useState } from 'react';
import { Menu, Search, LayoutList, LayoutGrid, Info, Film, Shield, X } from 'lucide-react';
import { Anime, AppView } from '../types/anime';
import { AnimePosterCard } from '../components/AnimePosterCard';
import { useAuth } from '../contexts/AuthContext';

type QuickFilter = 'Dhammaan' | 'Socda' | 'Dhammaaday' | 'Musalsal' | 'Filim';
const QUICK_FILTERS: QuickFilter[] = ['Dhammaan', 'Socda', 'Dhammaaday', 'Musalsal', 'Filim'];

interface HomePageProps {
  animes: Anime[];
  loading: boolean;
  onOpenMenu: () => void;
  onNavigate: (view: AppView) => void;
  onOpenAuth: () => void;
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
  const [quickFilter, setQuickFilter] = useState<QuickFilter>('Dhammaan');
  const [infoOpen, setInfoOpen] = useState(false);

  const filteredAnimes = useMemo(() => {
    if (quickFilter === 'Dhammaan') return animes;
    if (quickFilter === 'Socda' || quickFilter === 'Dhammaaday') {
      return animes.filter((a) => a.status === quickFilter);
    }
    return animes.filter((a) => a.type === quickFilter);
  }, [animes, quickFilter]);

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
          <h1 className="text-base sm:text-lg font-bold text-white truncate">
            Cusboonaysiintii Ugu Dambeysay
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
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-[#EF4444] hover:bg-white/5 transition-colors"
            aria-label="Macluumaadka Som Anime"
          >
            <Info className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Quick Filter Chips Row */}
      <div className="bg-[#18212D] border-b border-white/5 px-3 sm:px-5 py-2.5">
        <div className="max-w-7xl mx-auto flex items-center gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {QUICK_FILTERS.map((chip) => {
            const active = quickFilter === chip;
            return (
              <button
                key={chip}
                type="button"
                onClick={() => setQuickFilter(chip)}
                className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[#0091EA] text-white shadow-sm'
                    : 'bg-[#1F2A38] text-[#94A3B8] hover:text-white hover:bg-[#232F3E] border border-white/5'
                }`}
              >
                {chip}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-5 py-4">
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
                <h2 className="text-lg font-bold text-white">Wali wax anime ah laguma darin</h2>
                <p className="text-sm text-[#94A3B8] leading-relaxed">
                  Fadlan soo gal adigoo adeegsanaya akoonka Maamulka (Admin) si aad u soo geliso anime iyo xalqado cusub.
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
                Wax anime ah lagama helin qaybta <strong className="text-white">{quickFilter}</strong>.
              </p>
              <button
                type="button"
                onClick={() => setQuickFilter('Dhammaan')}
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
              <h3 className="text-base font-bold text-white">Ku saabsan Som Anime</h3>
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
                Ku soo dhawoow Som Anime!
              </p>
              <p>
                Som Anime waa madal casri ah oo loogu talagalay daawashada anime-ka oo ku qoran Af-Soomaali nadiif ah (Af-Maxaa-tiri).
              </p>
              <p>
                Waxaad awooddaa inaad raadiso anime, ku darsato liiskaaga, qiimeyso xalqadaha, kana daawato server-yo tayo sare leh.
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
