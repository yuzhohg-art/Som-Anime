import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Bookmark, Heart, Star } from 'lucide-react';
import { SafePosterImage } from '../components/SafePosterImage';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { fetchWatchlist } from '../lib/firestoreService';
import { AppView, WATCHLIST_STATUSES, WatchlistEntry } from '../types/anime';

interface WatchlistPageProps {
  onBack: () => void;
  onNavigate: (view: AppView) => void;
  onOpenAuth: () => void;
}

type FilterTab = 'all' | 'favorites' | (typeof WATCHLIST_STATUSES)[number];

export const WatchlistPage: React.FC<WatchlistPageProps> = ({
  onBack,
  onNavigate,
  onOpenAuth,
}) => {
  const { user, isVerified } = useAuth();
  const { showToast } = useToast();

  const [items, setItems] = useState<WatchlistEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<FilterTab>('all');

  const loadList = useCallback(async () => {
    if (!user || !isVerified) {
      setItems([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetchWatchlist(user.uid);
      setItems(res);
    } catch {
      showToast('Khalad ayaa dhacay soo dejinta liiskaaga.', 'error');
    } finally {
      setLoading(false);
    }
  }, [user, isVerified, showToast]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  const filtered = useMemo(() => {
    if (tab === 'all') return items;
    if (tab === 'favorites') return items.filter((i) => i.isFavorite);
    return items.filter((i) => i.status === tab);
  }, [items, tab]);

  const tabs: { id: FilterTab; label: string }[] = [
    { id: 'all', label: 'Dhammaan' },
    { id: 'favorites', label: 'Jecel' },
    { id: 'Daawanaya', label: 'Daawanaya' },
    { id: 'Dhameystay', label: 'Dhameystay' },
    { id: 'Qorsheynaya', label: 'Qorsheynaya' },
    { id: 'Joojiyay', label: 'Joojiyay' },
  ];

  return (
    <div className="min-h-screen bg-[#141B24] flex flex-col">
      <header className="sticky top-0 z-30 bg-[#1F2A38] border-b border-white/10">
        <div className="h-14 px-2 sm:px-4 flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-white hover:bg-white/5 shrink-0"
            aria-label="Dib u noqo"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-base sm:text-lg font-bold text-white truncate">Liiskayga</h1>
        </div>

        <div className="flex items-center gap-1 overflow-x-auto px-3 pb-2.5 no-scrollbar">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                tab === t.id
                  ? 'bg-[#0091EA] text-white'
                  : 'bg-[#141B24] text-[#94A3B8] hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-5 py-4">
        {!user || !isVerified ? (
          <div className="min-h-[60vh] flex items-center justify-center p-4">
            <div className="max-w-md w-full bg-[#1F2A38] border border-white/10 rounded-xl p-6 text-center space-y-4">
              <Bookmark className="w-9 h-9 text-[#0091EA] mx-auto" />
              <h2 className="text-base font-bold text-white">
                {user ? 'Xaqiiji iimaylkaaga' : 'Soo gal si aad u aragto liiskaaga'}
              </h2>
              <p className="text-sm text-[#94A3B8]">
                {user
                  ? 'Fadlan xaqiiji cinwaanka iimaylkaaga si aad u keydiso una maamusho Liiskayga.'
                  : 'Keydi anime-yada aad daawanayso iyo kuwa aad jeceshahay.'}
              </p>
              <button
                type="button"
                onClick={onOpenAuth}
                className="px-5 py-2.5 rounded-lg bg-[#0091EA] hover:bg-[#1E88E5] text-white text-sm font-semibold"
              >
                {user ? 'Xaqiiji Iimaylka' : 'Soo Gal / Is Diiwaangeli'}
              </button>
            </div>
          </div>
        ) : loading ? (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2.5 sm:gap-3.5">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="aspect-[2/3] rounded-md bg-[#1F2A38] animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="min-h-[55vh] flex flex-col items-center justify-center text-center p-4 space-y-2">
            <Bookmark className="w-10 h-10 text-[#94A3B8]/50" />
            <h2 className="text-base font-bold text-white">Liiskaagu wuu madhan yahay</h2>
            <p className="text-sm text-[#94A3B8]">
              Fur bogga anime-ga oo guji &quot;Liiskayga ku dar&quot; ama calaamadda wadnaha.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2.5 sm:gap-3.5">
            {filtered.map((entry) => (
              <button
                key={entry.animeId}
                type="button"
                onClick={() => onNavigate({ name: 'anime', animeId: entry.animeId })}
                className="group w-full text-left"
              >
                <div className="relative w-full aspect-[2/3] rounded-lg overflow-hidden bg-[#1F2A38] border border-white/5">
                  <SafePosterImage
                    src={entry.animePosterUrl}
                    alt={entry.animeTitle}
                    fallbackTitle={entry.animeTitle}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform"
                  />
                  {entry.isFavorite && (
                    <div className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/65 flex items-center justify-center">
                      <Heart className="w-3.5 h-3.5 fill-[#EF4444] text-[#EF4444]" />
                    </div>
                  )}
                  {entry.status !== 'None' && (
                    <div className="absolute inset-x-0 bottom-0 p-2 bg-gradient-to-t from-black/90 via-black/50 to-transparent">
                      <span className="text-[11px] font-semibold text-white">
                        {entry.status}
                      </span>
                    </div>
                  )}
                </div>
                <div className="mt-1.5 space-y-0.5 px-0.5">
                  <h3 className="text-xs sm:text-[13px] font-medium text-white truncate">
                    {entry.animeTitle}
                  </h3>
                  <div className="flex items-center justify-between text-[11px] text-[#94A3B8]">
                    <span className="truncate">{entry.animeStatus}</span>
                    <span className="inline-flex items-center gap-1 tabular-nums text-white/90">
                      <Star className="w-3 h-3 fill-[#FBC02D] text-[#FBC02D]" />
                      {entry.animeAverageRating > 0
                        ? entry.animeAverageRating.toFixed(1)
                        : '0.0'}
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};
