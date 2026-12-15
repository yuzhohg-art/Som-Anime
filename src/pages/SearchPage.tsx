import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowUpDown, Filter, Search, X } from 'lucide-react';
import {
  Anime,
  ANIME_STATUSES,
  ANIME_TYPES,
  AppView,
  SOMALI_GENRES,
} from '../types/anime';
import { AnimePosterCard } from '../components/AnimePosterCard';

interface SearchPageProps {
  animes: Anime[];
  initialGenre?: string;
  onBack: () => void;
  onNavigate: (view: AppView) => void;
}

type SortOption = 'newest' | 'rating' | 'alpha';

export const SearchPage: React.FC<SearchPageProps> = ({
  animes,
  initialGenre = '',
  onBack,
  onNavigate,
}) => {
  const [queryText, setQueryText] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);

  const [selectedStatus, setSelectedStatus] = useState<string>('');
  const [selectedType, setSelectedType] = useState<string>('');
  const [selectedGenre, setSelectedGenre] = useState<string>(initialGenre);
  const [selectedYear, setSelectedYear] = useState<string>('');

  const availableYears = useMemo(() => {
    const yrs = Array.from(new Set(animes.map((a) => a.year).filter(Boolean))).sort(
      (a, b) => b - a
    );
    return yrs;
  }, [animes]);

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    const list = animes.filter((anime) => {
      if (q) {
        const hit =
          anime.title.toLowerCase().includes(q) ||
          anime.englishTitle.toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (selectedStatus && anime.status !== selectedStatus) return false;
      if (selectedType && anime.type !== selectedType) return false;
      if (selectedGenre && !anime.genres.includes(selectedGenre)) return false;
      if (selectedYear && String(anime.year) !== selectedYear) return false;
      return true;
    });

    if (sortBy === 'rating') {
      return [...list].sort((a, b) => (b.averageRating || 0) - (a.averageRating || 0));
    }
    if (sortBy === 'alpha') {
      return [...list].sort((a, b) => a.title.localeCompare(b.title));
    }
    return list;
  }, [animes, queryText, selectedStatus, selectedType, selectedGenre, selectedYear, sortBy]);

  const activeFilterCount =
    (selectedStatus ? 1 : 0) +
    (selectedType ? 1 : 0) +
    (selectedGenre ? 1 : 0) +
    (selectedYear ? 1 : 0);

  const clearFilters = () => {
    setSelectedStatus('');
    setSelectedType('');
    setSelectedGenre('');
    setSelectedYear('');
  };

  return (
    <div className="min-h-screen bg-[#141B24] flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 h-14 bg-[#1F2A38] border-b border-white/10 px-2 sm:px-4 flex items-center gap-2">
        <button
          type="button"
          onClick={onBack}
          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-white hover:bg-white/5 shrink-0"
          aria-label="Dib u noqo"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <div className="flex-1 min-w-0 relative">
          <input
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Geli magaca anime-ga..."
            autoFocus
            className="w-full h-10 bg-transparent text-sm sm:text-base text-white placeholder-[#94A3B8] focus:outline-none pr-8"
          />
          {queryText && (
            <button
              type="button"
              onClick={() => setQueryText('')}
              className="absolute right-1 top-1/2 -translate-y-1/2 p-1.5 text-[#94A3B8] hover:text-white"
              aria-label="Tirtir qoraalka"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="relative flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => setSortMenuOpen((prev) => !prev)}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-white/90 hover:bg-white/5"
            aria-label="Kala saar"
          >
            <ArrowUpDown className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => setFilterOpen(true)}
            className={`min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg transition-colors ${
              activeFilterCount > 0 ? 'text-[#0091EA]' : 'text-white/90 hover:bg-white/5'
            }`}
            aria-label="Shaandhee"
          >
            <Filter className="w-5 h-5" />
          </button>

          {sortMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setSortMenuOpen(false)}
              />
              <div className="absolute right-0 top-12 z-50 w-52 bg-[#232F3E] border border-white/10 rounded-xl shadow-2xl py-1.5">
                {[
                  { id: 'newest' as SortOption, label: 'Ugu Cusub' },
                  { id: 'rating' as SortOption, label: 'Qiimeynta Ugu Sareysa' },
                  { id: 'alpha' as SortOption, label: 'Alifbeetada (A - Z)' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setSortBy(opt.id);
                      setSortMenuOpen(false);
                    }}
                    className={`w-full px-4 py-2.5 text-left text-sm transition-colors ${
                      sortBy === opt.id
                        ? 'text-[#0091EA] bg-[#0091EA]/10 font-semibold'
                        : 'text-white/90 hover:bg-white/5'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </header>

      {/* Active filter summary bar */}
      {activeFilterCount > 0 && (
        <div className="max-w-7xl w-full mx-auto px-3 sm:px-5 pt-3 flex items-center justify-between gap-2 text-xs text-[#94A3B8]">
          <div className="flex flex-wrap items-center gap-2">
            {selectedStatus && <span>Xaaladda: {selectedStatus}</span>}
            {selectedType && <span>· Qaabka: {selectedType}</span>}
            {selectedGenre && <span>· Qaybta: {selectedGenre}</span>}
            {selectedYear && <span>· Sanadka: {selectedYear}</span>}
          </div>
          <button
            type="button"
            onClick={clearFilters}
            className="text-[#0091EA] hover:underline font-medium shrink-0"
          >
            Nadiifi
          </button>
        </div>
      )}

      {/* Results Grid */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-5 py-4">
        {animes.length === 0 ? (
          <div className="min-h-[65vh] flex items-center justify-center p-4">
            <div className="max-w-md w-full bg-[#1F2A38] border border-white/10 rounded-xl p-7 text-center space-y-2">
              <Search className="w-8 h-8 text-[#0091EA] mx-auto mb-2" />
              <h2 className="text-lg font-bold text-white">Wali wax anime ah laguma darin</h2>
              <p className="text-sm text-[#94A3B8] leading-relaxed">
                Fadlan soo gal adigoo adeegsanaya akoonka Maamulka (Admin) si aad u soo geliso anime iyo xalqado cusub.
              </p>
            </div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="min-h-[55vh] flex flex-col items-center justify-center text-center p-4 space-y-3">
            <Search className="w-10 h-10 text-[#94A3B8]/50" />
            <h2 className="text-base font-bold text-white">Wax anime ah lama helin</h2>
            <p className="text-sm text-[#94A3B8]">
              Isku day magac kale ama beddel shaandhada aad dooratay.
            </p>
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={clearFilters}
                className="px-4 py-2 rounded-lg bg-[#0091EA] text-white text-sm font-semibold"
              >
                Nadiifi Shaandhada
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2.5 sm:gap-3.5">
            {filtered.map((anime) => (
              <AnimePosterCard
                key={anime.id}
                anime={anime}
                onClick={() => onNavigate({ name: 'anime', animeId: anime.id })}
              />
            ))}
          </div>
        )}
      </main>

      {/* Filter Modal */}
      {filterOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80">
          <div className="w-full sm:max-w-lg max-h-[85vh] bg-[#1F2A38] border border-white/10 rounded-t-2xl sm:rounded-xl flex flex-col shadow-2xl">
            <div className="flex items-center justify-between px-5 py-3.5 bg-[#232F3E] border-b border-white/10 rounded-t-2xl sm:rounded-t-xl">
              <h3 className="text-base font-bold text-white">Shaandhee Anime-yada</h3>
              <button
                type="button"
                onClick={() => setFilterOpen(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center text-[#94A3B8] hover:text-white rounded-lg"
                aria-label="Xir"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* Status */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[#94A3B8]">Xaaladda</label>
                <div className="flex flex-wrap gap-2">
                  {['', ...ANIME_STATUSES].map((st) => (
                    <button
                      key={st || 'all'}
                      type="button"
                      onClick={() => setSelectedStatus(st)}
                      className={`px-3 py-2 rounded-lg text-xs font-medium border transition-colors ${
                        selectedStatus === st
                          ? 'bg-[#0091EA] border-[#0091EA] text-white'
                          : 'bg-[#141B24] border-white/10 text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {st || 'Dhammaan'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Type */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[#94A3B8]">Qaabka</label>
                <div className="flex flex-wrap gap-2">
                  {['', ...ANIME_TYPES].map((tp) => (
                    <button
                      key={tp || 'all'}
                      type="button"
                      onClick={() => setSelectedType(tp)}
                      className={`px-3 py-2 rounded-lg text-xs font-medium border transition-colors ${
                        selectedType === tp
                          ? 'bg-[#0091EA] border-[#0091EA] text-white'
                          : 'bg-[#141B24] border-white/10 text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {tp || 'Dhammaan'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Genre */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[#94A3B8]">Qaybta (Genre)</label>
                <select
                  value={selectedGenre}
                  onChange={(e) => setSelectedGenre(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-lg bg-[#141B24] border border-white/10 text-sm text-white focus:outline-none focus:border-[#0091EA]"
                >
                  <option value="">Dhammaan Qaybaha</option>
                  {SOMALI_GENRES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>

              {/* Year */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[#94A3B8]">Sanadka</label>
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-lg bg-[#141B24] border border-white/10 text-sm text-white focus:outline-none focus:border-[#0091EA]"
                >
                  <option value="">Dhammaan Sanadaha</option>
                  {availableYears.map((y) => (
                    <option key={y} value={String(y)}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="p-4 bg-[#18212D] border-t border-white/10 flex items-center gap-3">
              <button
                type="button"
                onClick={clearFilters}
                className="flex-1 min-h-[44px] rounded-lg bg-[#232F3E] text-white text-sm font-medium border border-white/10"
              >
                Nadiifi
              </button>
              <button
                type="button"
                onClick={() => setFilterOpen(false)}
                className="flex-1 min-h-[44px] rounded-lg bg-[#0091EA] hover:bg-[#1E88E5] text-white text-sm font-semibold"
              >
                Codso Shaandhada
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
