import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Plus, Shield, Upload } from 'lucide-react';
import { SafePosterImage } from '../components/SafePosterImage';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import {
  AnimeInput,
  createAnime,
  fetchAnimeById,
  generateNewAnimeId,
  updateAnime,
} from '../lib/firestoreService';
import { uploadAnimePoster } from '../lib/storageService';
import {
  ANIME_STATUSES,
  ANIME_TYPES,
  AnimeStatus,
  AnimeType,
  AppView,
  CONTENT_LEVELS,
  ContentLevel,
  MAIN_CATEGORIES,
  SOMALI_GENRES,
  SOMALI_SEASONS,
} from '../types/anime';

interface AdminAnimeFormPageProps {
  animeId?: string;
  onBack: () => void;
  onNavigate: (view: AppView) => void;
  onRefreshCatalog: () => Promise<void>;
}

const EMPTY_ANIME_FORM: AnimeInput = {
  title: '',
  englishTitle: '',
  posterUrl: '',
  synopsis: '',
  status: 'Socda',
  type: 'Musalsal',
  season: 'Dayrta',
  year: new Date().getFullYear(),
  episodeCount: 12,
  ageRating: '13+',
  genres: [],
  source: 'Taxane',
  duration: '23 daqiiqo',
  startDate: '',
  endDate: '',
  studio: '',
  malScore: 0,
  malVotes: 0,
  trailerUrl: '',
  contentRating: {
    violence: 'Majiro',
    profanity: 'Majiro',
    inappropriate: 'Majiro',
    scary: 'Majiro',
    drugs: 'Majiro',
  },
};

export const AdminAnimeFormPage: React.FC<AdminAnimeFormPageProps> = ({
  animeId,
  onBack,
  onNavigate,
  onRefreshCatalog,
}) => {
  const { isAdmin } = useAuth();
  const { showToast } = useToast();

  const isEdit = Boolean(animeId);
  const targetId = useMemo(() => animeId || generateNewAnimeId(), [animeId]);

  const [form, setForm] = useState<AnimeInput>(EMPTY_ANIME_FORM);
  const [loading, setLoading] = useState(isEdit);
  const [uploadingPoster, setUploadingPoster] = useState(false);
  const [savingMode, setSavingMode] = useState<'save' | 'saveAndAddEp' | null>(null);

  useEffect(() => {
    if (!animeId) return;
    let active = true;
    setLoading(true);
    fetchAnimeById(animeId)
      .then((a) => {
        if (!active || !a) return;
        setForm({
          title: a.title,
          englishTitle: a.englishTitle,
          posterUrl: a.posterUrl,
          synopsis: a.synopsis,
          status: a.status,
          type: a.type,
          season: a.season,
          year: a.year,
          episodeCount: a.episodeCount,
          ageRating: a.ageRating,
          genres: a.genres || [],
          source: a.source,
          duration: a.duration,
          startDate: a.startDate,
          endDate: a.endDate,
          studio: a.studio,
          malScore: a.malScore,
          malVotes: a.malVotes,
          trailerUrl: a.trailerUrl,
          contentRating: a.contentRating || EMPTY_ANIME_FORM.contentRating,
        });
      })
      .catch(() => {
        showToast('Khalad ayaa dhacay soo dejinta xogta anime-ga.', 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [animeId, showToast]);

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[#141B24] flex flex-col items-center justify-center p-6 text-center space-y-4">
        <Shield className="w-12 h-12 text-[#EF4444]" />
        <h2 className="text-lg font-bold text-white">Ogolaansho la&apos;aan</h2>
        <button
          type="button"
          onClick={onBack}
          className="px-5 py-2.5 rounded-lg bg-[#0091EA] text-white text-sm font-semibold"
        >
          Dib u noqo
        </button>
      </div>
    );
  }

  const handlePosterFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPoster(true);
    try {
      const downloadUrl = await uploadAnimePoster(file, targetId);
      setForm((p) => ({ ...p, posterUrl: downloadUrl }));
      showToast('Sawirka waa la soo geliyay Firebase Storage!', 'success');
    } catch (err) {
      const msg = (err as { code?: string })?.code || '';
      if (msg.includes('storage/unauthorized')) {
        showToast(
          'Ogolaanshaha Firebase Storage ma furna. Fadlan ku dar storage.rules gudaha Firebase Console -> Storage -> Rules.',
          'error'
        );
      } else {
        showToast('Sawirka lama soo gelin karin. Hubi xiriirka ama isticmaal URL.', 'error');
      }
    } finally {
      setUploadingPoster(false);
      e.target.value = '';
    }
  };

  const handleSave = async (afterAction: 'save' | 'saveAndAddEp') => {
    if (!form.title.trim()) {
      showToast('Fadlan geli magaca anime-ga.', 'error');
      return;
    }
    if (!form.posterUrl.trim()) {
      showToast('Fadlan geli sawirka poster-ka (URL ama soo geli fayl).', 'error');
      return;
    }
    if (form.posterUrl.trim().startsWith('data:')) {
      showToast('Fadlan isticmaal linkiga sawirka ama soo geli faylka si uu u aado Storage.', 'error');
      return;
    }

    setSavingMode(afterAction);
    try {
      let savedId = targetId;
      if (isEdit && animeId) {
        await updateAnime(animeId, form);
        savedId = animeId;
      } else {
        savedId = await createAnime(form, targetId);
      }
      await onRefreshCatalog();
      showToast('Si guul leh ayaa loo keydiyay!', 'success');

      if (afterAction === 'saveAndAddEp') {
        onNavigate({ name: 'adminAnimeEpisodes', animeId: savedId });
      } else {
        onBack();
      }
    } catch {
      showToast('Khalad ayaa dhacay keydinta anime-ga.', 'error');
    } finally {
      setSavingMode(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#141B24] flex flex-col">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 h-14 bg-[#1F2A38] border-b border-white/10 px-2 sm:px-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-white hover:bg-white/5 shrink-0"
            aria-label="Dib u noqo"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-base sm:text-lg font-bold text-white truncate">
            {isEdit ? 'Wax ka beddel Anime' : 'Ku dar Anime Cusub'}
          </h1>
        </div>

        {isEdit && animeId && (
          <button
            type="button"
            onClick={() => onNavigate({ name: 'adminAnimeEpisodes', animeId })}
            className="min-h-[40px] px-3.5 rounded-lg bg-[#0091EA] hover:bg-[#1E88E5] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 shrink-0"
          >
            <Plus className="w-4 h-4" />
            Ku dar Xalqad Cusub
          </button>
        )}
      </header>

      <main className="flex-1 w-full max-w-4xl mx-auto p-4 sm:p-6 pb-28">
        {loading ? (
          <div className="space-y-4">
            <div className="h-32 rounded-xl bg-[#1F2A38] animate-pulse" />
            <div className="h-64 rounded-xl bg-[#1F2A38] animate-pulse" />
          </div>
        ) : (
          <div className="space-y-5 text-sm">
            {/* Poster Preview & Upload */}
            <section className="bg-[#1F2A38] border border-white/10 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row gap-4 items-start">
              <div className="w-24 sm:w-28 aspect-[2/3] rounded-lg bg-[#141B24] border border-white/10 overflow-hidden shrink-0">
                <SafePosterImage
                  src={form.posterUrl}
                  alt="Poster"
                  lazy={false}
                  iconClassName="w-7 h-7 opacity-70"
                />
              </div>

              <div className="flex-1 w-full space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-[#94A3B8] mb-1.5">
                    Sawirka Poster-ka (Soo geli fayl ama geli URL) *
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      type="url"
                      value={form.posterUrl}
                      onChange={(e) => setForm((p) => ({ ...p, posterUrl: e.target.value }))}
                      placeholder="https://..."
                      className="flex-1 min-h-[44px] px-3.5 rounded-lg bg-[#141B24] border border-white/10 text-white placeholder-[#94A3B8]/50 focus:outline-none focus:border-[#0091EA]"
                    />
                    <label className="min-h-[44px] px-4 rounded-lg bg-[#232F3E] hover:bg-[#2C3B4E] border border-white/10 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer shrink-0">
                      <Upload className="w-4 h-4 text-[#0091EA]" />
                      {uploadingPoster ? 'Soo gelinayaa...' : 'Soo geli Sawir'}
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingPoster}
                        onChange={handlePosterFile}
                        className="hidden"
                      />
                    </label>
                  </div>
                  <p className="text-[11px] text-[#94A3B8] mt-1.5">
                    Sawirrada waxaa si toos ah loogu yareeyaa 600px laguna keydiyaa Firebase Storage.
                  </p>
                </div>
              </div>
            </section>

            {/* Main Info */}
            <section className="bg-[#1F2A38] border border-white/10 rounded-xl p-4 sm:p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Magaca Anime-ga *
                  </label>
                  <input
                    type="text"
                    value={form.title}
                    onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                    placeholder="Tusaale: Solo Leveling"
                    className="w-full min-h-[44px] px-3.5 rounded-lg bg-[#141B24] border border-white/10 text-white focus:outline-none focus:border-[#0091EA]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Magaca Ingiriiska
                  </label>
                  <input
                    type="text"
                    value={form.englishTitle}
                    onChange={(e) => setForm((p) => ({ ...p, englishTitle: e.target.value }))}
                    className="w-full min-h-[44px] px-3.5 rounded-lg bg-[#141B24] border border-white/10 text-white focus:outline-none focus:border-[#0091EA]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Sheekada / Faahfaahinta (Af-Soomaali)
                </label>
                <textarea
                  rows={4}
                  value={form.synopsis}
                  onChange={(e) => setForm((p) => ({ ...p, synopsis: e.target.value }))}
                  placeholder="Ku qor faahfaahinta anime-ga Af-Soomaali..."
                  className="w-full p-3.5 rounded-lg bg-[#141B24] border border-white/10 text-white focus:outline-none focus:border-[#0091EA]"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Xaaladda</label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, status: e.target.value as AnimeStatus }))
                    }
                    className="w-full min-h-[44px] px-3 rounded-lg bg-[#141B24] border border-white/10 text-white"
                  >
                    {ANIME_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Qaabka</label>
                  <select
                    value={form.type}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, type: e.target.value as AnimeType }))
                    }
                    className="w-full min-h-[44px] px-3 rounded-lg bg-[#141B24] border border-white/10 text-white"
                  >
                    {ANIME_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Xilliga</label>
                  <select
                    value={form.season}
                    onChange={(e) => setForm((p) => ({ ...p, season: e.target.value }))}
                    className="w-full min-h-[44px] px-3 rounded-lg bg-[#141B24] border border-white/10 text-white"
                  >
                    {SOMALI_SEASONS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Sanadka</label>
                  <input
                    type="number"
                    value={form.year}
                    onChange={(e) => setForm((p) => ({ ...p, year: Number(e.target.value) }))}
                    className="w-full min-h-[44px] px-3 rounded-lg bg-[#141B24] border border-white/10 text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Tirada Xalqadaha
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.episodeCount}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, episodeCount: Number(e.target.value) }))
                    }
                    className="w-full min-h-[44px] px-3 rounded-lg bg-[#141B24] border border-white/10 text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Da&apos;da (Age Rating)
                  </label>
                  <input
                    type="text"
                    value={form.ageRating}
                    onChange={(e) => setForm((p) => ({ ...p, ageRating: e.target.value }))}
                    placeholder="13+"
                    className="w-full min-h-[44px] px-3 rounded-lg bg-[#141B24] border border-white/10 text-white"
                  />
                </div>
              </div>
            </section>

            {/* Genres */}
            <section className="bg-[#1F2A38] border border-white/10 rounded-xl p-4 sm:p-5 space-y-2.5">
              <h2 className="text-xs font-bold text-[#94A3B8]">Qaybaha (Genres)</h2>
              <div className="flex flex-wrap gap-2">
                {SOMALI_GENRES.map((g) => {
                  const active = form.genres.includes(g);
                  return (
                    <button
                      key={g}
                      type="button"
                      onClick={() =>
                        setForm((p) => ({
                          ...p,
                          genres: active
                            ? p.genres.filter((x) => x !== g)
                            : [...p.genres, g].slice(0, 15),
                        }))
                      }
                      className={`min-h-[36px] px-3 rounded-lg text-xs font-medium border transition-colors ${
                        active
                          ? 'bg-[#0091EA] border-[#0091EA] text-white'
                          : 'bg-[#141B24] border-white/10 text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {g}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Metadata & Trailer */}
            <section className="bg-[#1F2A38] border border-white/10 rounded-xl p-4 sm:p-5 space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Qaybta Bogga Hore (Category)
                  </label>
                  <select
                    value={form.source}
                    onChange={(e) => {
                      const val = e.target.value;
                      setForm((p) => ({
                        ...p,
                        source: val,
                        type:
                          val === 'Hindi Films' || val === 'American films'
                            ? 'Filim'
                            : val === 'Taxane'
                            ? 'Musalsal'
                            : p.type,
                      }));
                    }}
                    className="w-full min-h-[44px] px-3 rounded-lg bg-[#141B24] border border-white/10 text-white"
                  >
                    {MAIN_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                    {!MAIN_CATEGORIES.includes(form.source as (typeof MAIN_CATEGORIES)[number]) &&
                      form.source && (
                        <option value={form.source}>{form.source}</option>
                      )}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Muddada Xalqadda
                  </label>
                  <input
                    type="text"
                    value={form.duration}
                    onChange={(e) => setForm((p) => ({ ...p, duration: e.target.value }))}
                    className="w-full min-h-[44px] px-3 rounded-lg bg-[#141B24] border border-white/10 text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Istuudiyaha
                  </label>
                  <input
                    type="text"
                    value={form.studio}
                    onChange={(e) => setForm((p) => ({ ...p, studio: e.target.value }))}
                    className="w-full min-h-[44px] px-3 rounded-lg bg-[#141B24] border border-white/10 text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Taariikhda Bilowga
                  </label>
                  <input
                    type="text"
                    value={form.startDate}
                    onChange={(e) => setForm((p) => ({ ...p, startDate: e.target.value }))}
                    placeholder="2026-09-28"
                    className="w-full min-h-[44px] px-3 rounded-lg bg-[#141B24] border border-white/10 text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Taariikhda Dhammaadka
                  </label>
                  <input
                    type="text"
                    value={form.endDate}
                    onChange={(e) => setForm((p) => ({ ...p, endDate: e.target.value }))}
                    placeholder="2026-12-13"
                    className="w-full min-h-[44px] px-3 rounded-lg bg-[#141B24] border border-white/10 text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Dhibcaha MAL (0-10)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    max={10}
                    value={form.malScore}
                    onChange={(e) => setForm((p) => ({ ...p, malScore: Number(e.target.value) }))}
                    className="w-full min-h-[44px] px-3 rounded-lg bg-[#141B24] border border-white/10 text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Linkiga Muuqaalka Horudhaca (YouTube Trailer URL)
                </label>
                <input
                  type="url"
                  value={form.trailerUrl}
                  onChange={(e) => setForm((p) => ({ ...p, trailerUrl: e.target.value }))}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="w-full min-h-[44px] px-3.5 rounded-lg bg-[#141B24] border border-white/10 text-white"
                />
              </div>
            </section>

            {/* Content Rating */}
            <section className="bg-[#1F2A38] border border-white/10 rounded-xl p-4 sm:p-5 space-y-3">
              <h2 className="text-sm font-bold text-white">Qiimeynta Nuxurka</h2>
              <div className="space-y-2.5">
                {(
                  [
                    ['violence', 'Rabshad iyo Dhiig'],
                    ['profanity', 'Hadallo Xun'],
                    ['inappropriate', 'Muuqaallo aan Habboonayn'],
                    ['scary', 'Muuqaallo Cabsi ama Naxdin leh'],
                    ['drugs', 'Maandooriye, Khamri iyo Sigaar'],
                  ] as const
                ).map(([key, label]) => (
                  <div key={key} className="flex items-center justify-between gap-3">
                    <span className="text-xs sm:text-sm text-white/90">{label}</span>
                    <select
                      value={form.contentRating[key]}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          contentRating: {
                            ...p.contentRating,
                            [key]: e.target.value as ContentLevel,
                          },
                        }))
                      }
                      className="min-h-[40px] px-3 rounded-lg bg-[#141B24] border border-white/10 text-xs sm:text-sm text-white"
                    >
                      {CONTENT_LEVELS.map((lvl) => (
                        <option key={lvl} value={lvl}>
                          {lvl}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </main>

      {/* Sticky Bottom Save Actions */}
      {!loading && (
        <div className="sticky bottom-0 z-20 bg-[#18212D] border-t border-white/10 p-3 sm:p-4">
          <div className="max-w-4xl mx-auto flex flex-col sm:flex-row gap-2.5 justify-end">
            <button
              type="button"
              disabled={Boolean(savingMode) || uploadingPoster}
              onClick={() => handleSave('save')}
              className="min-h-[46px] px-5 rounded-lg bg-[#232F3E] hover:bg-[#2C3B4E] border border-white/10 text-white text-sm font-semibold disabled:opacity-60"
            >
              {savingMode === 'save' ? 'Keydinayaa...' : 'Keydi Anime-ga'}
            </button>
            <button
              type="button"
              disabled={Boolean(savingMode) || uploadingPoster}
              onClick={() => handleSave('saveAndAddEp')}
              className="min-h-[46px] px-5 rounded-lg bg-[#0091EA] hover:bg-[#1E88E5] text-white text-sm font-semibold disabled:opacity-60"
            >
              {savingMode === 'saveAndAddEp'
                ? 'Keydinayaa...'
                : isEdit
                ? 'Keydi & Ku dar Xalqad'
                : 'Keydi & Ku dar Xalqadda 1-aad'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
