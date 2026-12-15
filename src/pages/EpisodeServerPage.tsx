import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Disc,
  Info,
  MessageSquare,
  Server,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import {
  fetchAnimeById,
  fetchEpisodes,
  fetchUserEpisodeRating,
  submitEpisodeRating,
} from '../lib/firestoreService';
import { Anime, AppView, Episode } from '../types/anime';

interface EpisodeServerPageProps {
  animeId: string;
  episodeId: string;
  onBack: () => void;
  onNavigate: (view: AppView) => void;
  onRequireAuth: () => void;
}

export const EpisodeServerPage: React.FC<EpisodeServerPageProps> = ({
  animeId,
  episodeId,
  onBack,
  onNavigate,
  onRequireAuth,
}) => {
  const { user, isVerified } = useAuth();
  const { showToast } = useToast();

  const [anime, setAnime] = useState<Anime | null>(null);
  const [episodes, setEpisodes] = useState<Episode[]>([]);
  const [loading, setLoading] = useState(true);

  const [sliderScore, setSliderScore] = useState<number>(0);
  const [hasRated, setHasRated] = useState(false);
  const [savingRating, setSavingRating] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [a, eps] = await Promise.all([fetchAnimeById(animeId), fetchEpisodes(animeId)]);
      setAnime(a);
      setEpisodes(eps);

      if (user && isVerified) {
        const myScore = await fetchUserEpisodeRating(animeId, episodeId, user.uid);
        if (myScore !== null) {
          setSliderScore(myScore);
          setHasRated(true);
        } else {
          setSliderScore(0);
          setHasRated(false);
        }
      }
    } catch {
      showToast('Khalad ayaa dhacay soo dejinta xalqadda.', 'error');
    } finally {
      setLoading(false);
    }
  }, [animeId, episodeId, user, isVerified, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const orderedAsc = useMemo(
    () => [...episodes].sort((a, b) => a.episodeNumber - b.episodeNumber),
    [episodes]
  );

  const currentIdx = orderedAsc.findIndex((e) => e.id === episodeId);
  const currentEpisode = currentIdx >= 0 ? orderedAsc[currentIdx] : null;
  const prevEpisode = currentIdx > 0 ? orderedAsc[currentIdx - 1] : null;
  const nextEpisode =
    currentIdx >= 0 && currentIdx < orderedAsc.length - 1 ? orderedAsc[currentIdx + 1] : null;

  const commitRating = async (scoreToSave: number) => {
    if (!currentEpisode) return;
    if (!user || !isVerified) {
      onRequireAuth();
      return;
    }
    setSavingRating(true);
    try {
      const res = await submitEpisodeRating(animeId, currentEpisode.id, user.uid, scoreToSave);
      setEpisodes((prev) =>
        prev.map((ep) =>
          ep.id === currentEpisode.id
            ? { ...ep, averageRating: res.averageRating, ratingCount: res.ratingCount }
            : ep
        )
      );
      setHasRated(true);
      showToast(`Qiimeynta xalqadda (${scoreToSave}/10) waa la keydiyay!`, 'success');
    } catch {
      showToast('Khalad ayaa dhacay keydinta qiimeynta.', 'error');
    } finally {
      setSavingRating(false);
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
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="h-4 w-36 bg-[#232F3E] rounded animate-pulse" />
        </header>
        <div className="max-w-3xl mx-auto p-4 space-y-4 animate-pulse">
          <div className="h-24 bg-[#1F2A38] rounded-xl" />
          <div className="h-14 bg-[#1F2A38] rounded-xl" />
          <div className="h-14 bg-[#1F2A38] rounded-xl" />
        </div>
      </div>
    );
  }

  if (!currentEpisode || !anime) {
    return (
      <div className="min-h-screen bg-[#141B24] flex flex-col items-center justify-center p-6 text-center space-y-4">
        <Server className="w-10 h-10 text-[#94A3B8]" />
        <p className="text-base font-bold text-white">Xalqaddan lama helin</p>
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

  const sliderPercent = (sliderScore / 10) * 100;

  return (
    <div className="min-h-screen bg-[#141B24] flex flex-col">
      {/* Top Bar */}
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
            Xalqadda : {currentEpisode.episodeNumber}
          </h1>
        </div>

        {/* Right: Previous (<), Next (>), Comments */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            disabled={!prevEpisode}
            onClick={() =>
              prevEpisode &&
              onNavigate({ name: 'episode', animeId, episodeId: prevEpisode.id })
            }
            className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-lg text-white/90 hover:bg-white/5 disabled:opacity-30 disabled:pointer-events-none"
            aria-label="Xalqaddii hore"
          >
            <span className="w-6 h-6 rounded-full border border-current flex items-center justify-center">
              <ChevronLeft className="w-4 h-4" />
            </span>
          </button>

          <button
            type="button"
            disabled={!nextEpisode}
            onClick={() =>
              nextEpisode &&
              onNavigate({ name: 'episode', animeId, episodeId: nextEpisode.id })
            }
            className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-lg text-white/90 hover:bg-white/5 disabled:opacity-30 disabled:pointer-events-none"
            aria-label="Xalqadda xigta"
          >
            <span className="w-6 h-6 rounded-full border border-current flex items-center justify-center">
              <ChevronRight className="w-4 h-4" />
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              onNavigate({
                name: 'comments',
                animeId: anime.id,
                episodeId: currentEpisode.id,
                episodeNumber: currentEpisode.episodeNumber,
              })
            }
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-white/90 hover:bg-white/5"
            aria-label="Faallooyinka xalqadda"
          >
            <MessageSquare className="w-5 h-5" />
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-3xl mx-auto p-4 space-y-6">
        {/* Episode Rating Section */}
        <section className="space-y-3 pb-2 border-b border-white/10">
          <div className="flex items-center justify-between gap-2">
            <div className="text-sm font-semibold text-white tabular-nums">
              {currentEpisode.ratingCount > 0
                ? `${currentEpisode.averageRating.toFixed(2)}/10 (${currentEpisode.ratingCount} qof)`
                : 'Wali lama qiimeyn'}
            </div>
            {hasRated && (
              <span className="text-xs text-[#0091EA] font-medium tabular-nums">
                Qiimeyntaada: {sliderScore}/10
              </span>
            )}
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-xs sm:text-sm font-medium text-[#94A3B8]">
              Qiimeynta Xalqadda
            </span>
            <button
              type="button"
              disabled={savingRating}
              onClick={() => commitRating(sliderScore)}
              className="px-3 py-1.5 rounded-md bg-[#1F2A38] hover:bg-[#0091EA] text-xs font-semibold text-white border border-white/10 transition-colors disabled:opacity-60"
            >
              {savingRating ? 'Keydinayaa...' : 'Keydi Qiimeynta'}
            </button>
          </div>

          {/* 0 to 10 Slider */}
          <div className="pt-1 pb-2">
            <div className="relative flex items-center">
              <input
                type="range"
                min={0}
                max={10}
                step={1}
                value={sliderScore}
                onChange={(e) => setSliderScore(Number(e.target.value))}
                style={{
                  background: `linear-gradient(to right, #0091EA 0%, #0091EA ${sliderPercent}%, #334155 ${sliderPercent}%, #334155 100%)`,
                }}
                className="som-slider w-full h-1 rounded-full relative z-10"
                aria-label="Qiimeynta Xalqadda 0 ilaa 10"
              />
            </div>

            <div className="flex items-center justify-between text-xs text-[#94A3B8] mt-2 tabular-nums">
              <span>0</span>
              <span className="text-[#0091EA] font-bold">{sliderScore}</span>
              <span>10</span>
            </div>
          </div>
        </section>

        {/* Servers List */}
        <section className="space-y-3">
          {!currentEpisode.servers || currentEpisode.servers.length === 0 ? (
            <div className="bg-[#1F2A38] border border-white/10 rounded-xl p-8 text-center space-y-2">
              <Server className="w-9 h-9 text-[#94A3B8]/60 mx-auto" />
              <p className="text-sm font-semibold text-white">
                Wali wax server ah looma darin xalqaddan.
              </p>
              <p className="text-xs text-[#94A3B8]">
                Maamulaha ayaa dhawaan ku soo dari doona server-yada daawashada.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/5">
              {currentEpisode.servers.map((srv, idx) => {
                const isBackup = srv.status === 'backup';
                const targetServerId = srv.id || String(idx);
                return (
                  <div
                    key={targetServerId}
                    className="py-3 flex items-center justify-between gap-3"
                  >
                    <div className="shrink-0">
                      {isBackup ? (
                        <Disc className="w-6 h-6 text-[#22C55E]" />
                      ) : (
                        <Info className="w-6 h-6 text-[#F59E0B]" />
                      )}
                    </div>

                    <div
                      className={`flex-1 text-center text-sm sm:text-base font-medium truncate px-2 ${
                        isBackup ? 'text-[#22C55E]' : 'text-white'
                      }`}
                    >
                      {srv.name}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        try {
                          const root = document.documentElement as HTMLElement & {
                            webkitRequestFullscreen?: () => Promise<void> | void;
                          };
                          if (!document.fullscreenElement) {
                            if (root.requestFullscreen) {
                              Promise.resolve(root.requestFullscreen()).catch(() => {});
                            } else if (root.webkitRequestFullscreen) {
                              Promise.resolve(root.webkitRequestFullscreen()).catch(() => {});
                            }
                          }
                        } catch {
                          // ignore if blocked
                        }
                        try {
                          const ori = screen.orientation as ScreenOrientation & {
                            lock?: (o: string) => Promise<void>;
                          };
                          ori?.lock?.('landscape')?.catch?.(() => {});
                        } catch {
                          // ignore if unsupported or blocked in iframe
                        }
                        onNavigate({
                          name: 'player',
                          animeId,
                          episodeId: currentEpisode.id,
                          serverId: targetServerId,
                        });
                      }}
                      className="min-h-[38px] px-5 rounded bg-[#0091EA] hover:bg-[#1E88E5] text-white text-sm font-semibold transition-colors shrink-0"
                    >
                      Dooro
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

    </div>
  );
};
