import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Captions,
  Check,
  Pencil,
  Plus,
  Server,
  Shield,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import {
  createEpisode,
  deleteEpisode,
  fetchAnimeById,
  fetchEpisodes,
  updateEpisode,
} from '../lib/firestoreService';
import {
  Anime,
  Episode,
  EpisodeSubtitles,
  FIELD_LIMITS,
  SUBTITLE_LANGUAGES,
  ServerQuality,
  SubtitleLang,
  VideoServer,
} from '../types/anime';
import { extractCleanVideoUrl, resolveServerUrl } from '../lib/videoUtils';
import { parseSubtitles } from '../lib/subtitleParser';

interface AdminAnimeEpisodesPageProps {
  animeId: string;
  onBack: () => void;
  onRefreshCatalog: () => Promise<void>;
}

function makeDefaultServer(): VideoServer {
  return {
    id: `srv_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
    name: 'Server : ST',
    type: 'direct',
    url: '',
    qualities: [],
    downloadUrl: '',
    status: 'active',
  };
}

export const AdminAnimeEpisodesPage: React.FC<AdminAnimeEpisodesPageProps> = ({
  animeId,
  onBack,
  onRefreshCatalog,
}) => {
  const { isAdmin } = useAuth();
  const { showToast } = useToast();

  const [anime, setAnime] = useState<Anime | null>(null);
  const [episodes, setEpisodes] = useState<Episode[]>([]);
  const [loading, setLoading] = useState(true);

  const [editingEpisodeId, setEditingEpisodeId] = useState<string | null>(null);
  const [epNumber, setEpNumber] = useState<number>(1);
  const [epSuffix, setEpSuffix] = useState<string>('');
  const [servers, setServers] = useState<VideoServer[]>([makeDefaultServer()]);
  const [subtitles, setSubtitles] = useState<EpisodeSubtitles>({});
  const [savingMode, setSavingMode] = useState<'save' | 'saveAndNext' | null>(null);
  const [confirmDeleteEp, setConfirmDeleteEp] = useState<Episode | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [a, eps] = await Promise.all([
        fetchAnimeById(animeId, true),
        fetchEpisodes(animeId, true),
      ]);
      setAnime(a);
      setEpisodes(eps);
      if (!editingEpisodeId) {
        const maxEp = eps.reduce((acc, cur) => Math.max(acc, cur.episodeNumber), 0);
        setEpNumber(maxEp + 1);
      }
    } catch {
      showToast('Khalad ayaa dhacay soo dejinta xalqadaha.', 'error');
    } finally {
      setLoading(false);
    }
  }, [animeId, editingEpisodeId, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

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

  const resetToNewEpisode = (epsList: Episode[]) => {
    const maxEp = epsList.reduce((acc, cur) => Math.max(acc, cur.episodeNumber), 0);
    setEditingEpisodeId(null);
    setEpNumber(maxEp + 1);
    setEpSuffix('');
    setServers([makeDefaultServer()]);
    setSubtitles({});
  };

  const startEditEpisode = (ep: Episode) => {
    setEditingEpisodeId(ep.id);
    setEpNumber(ep.episodeNumber);
    setEpSuffix(ep.suffix || '');
    setServers(
      ep.servers && ep.servers.length > 0
        ? ep.servers.map((s) => ({
            ...s,
            url: resolveServerUrl(s),
            qualities: s.qualities || [],
          }))
        : [makeDefaultServer()]
    );
    setSubtitles(ep.subtitles ? { ...ep.subtitles } : {});
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubtitleFileUpload = async (
    langCode: SubtitleLang,
    langLabel: string,
    file: File
  ) => {
    if (file.size > FIELD_LIMITS.SUBTITLE_CONTENT_MAX) {
      showToast('Faylka tarjumaddu aad buu u weyn yahay (ugu badnaan 300KB).', 'error');
      return;
    }
    try {
      const text = (await file.text()).replace(/^\uFEFF/, '');
      const parsed = parseSubtitles(text);
      if (parsed.length === 0) {
        showToast('Faylka lama fahmin. Hubi inuu yahay .srt ama .vtt sax ah.', 'error');
        return;
      }
      setSubtitles((prev) => ({
        ...prev,
        [langCode]: {
          label: langLabel,
          content: text,
          url: prev[langCode]?.url || '',
        },
      }));
      showToast(`${langLabel}: ${parsed.length} sadar waa la geliyay!`, 'success');
    } catch {
      showToast('Khalad ayaa dhacay akhrinta faylka tarjumadda.', 'error');
    }
  };

  const handleSubtitleUrlChange = (
    langCode: SubtitleLang,
    langLabel: string,
    urlVal: string
  ) => {
    setSubtitles((prev) => {
      const existing = prev[langCode];
      const nextUrl = urlVal;
      if (!nextUrl.trim() && !existing?.content?.trim()) {
        const copy = { ...prev };
        delete copy[langCode];
        return copy;
      }
      return {
        ...prev,
        [langCode]: {
          label: langLabel,
          content: existing?.content || '',
          url: nextUrl,
        },
      };
    });
  };

  const handleClearSubtitle = (langCode: SubtitleLang) => {
    setSubtitles((prev) => {
      const copy = { ...prev };
      delete copy[langCode];
      return copy;
    });
  };

  const addServerRow = () => {
    setServers((prev) => [
      ...prev,
      {
        id: `srv_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        name: 'Server Kayd ah',
        type: 'direct',
        url: '',
        qualities: [],
        downloadUrl: '',
        status: 'backup',
      },
    ]);
  };

  const updateServerField = <K extends keyof VideoServer>(
    idx: number,
    key: K,
    value: VideoServer[K]
  ) => {
    setServers((prev) => prev.map((s, i) => (i === idx ? { ...s, [key]: value } : s)));
  };

  const addQualityToServer = (srvIdx: number) => {
    setServers((prev) =>
      prev.map((s, i) =>
        i === srvIdx
          ? { ...s, qualities: [...(s.qualities || []), { label: '720p', url: '' }] }
          : s
      )
    );
  };

  const updateQuality = (
    srvIdx: number,
    qIdx: number,
    field: keyof ServerQuality,
    val: string
  ) => {
    const cleanedVal = field === 'url' ? extractCleanVideoUrl(val) : val;
    setServers((prev) =>
      prev.map((s, i) =>
        i === srvIdx
          ? {
              ...s,
              qualities: (s.qualities || []).map((q, j) =>
                j === qIdx ? { ...q, [field]: cleanedVal } : q
              ),
            }
          : s
      )
    );
  };

  const removeQuality = (srvIdx: number, qIdx: number) => {
    setServers((prev) =>
      prev.map((s, i) =>
        i === srvIdx
          ? { ...s, qualities: (s.qualities || []).filter((_, j) => j !== qIdx) }
          : s
      )
    );
  };

  const handleSave = async (mode: 'save' | 'saveAndNext') => {
    const validServers = servers
      .map((s) => ({
        ...s,
        name: s.name.trim() || 'Server',
        url: extractCleanVideoUrl(s.url),
        downloadUrl: extractCleanVideoUrl(s.downloadUrl || ''),
        qualities: (s.qualities || [])
          .map((q) => ({ label: q.label.trim(), url: extractCleanVideoUrl(q.url) }))
          .filter((q) => q.label && q.url),
      }))
      .filter((s) => s.url);

    if (validServers.length === 0) {
      showToast('Fadlan ku dar ugu yaraan hal server oo leh Video URL.', 'error');
      return;
    }

    setSavingMode(mode);
    try {
      if (editingEpisodeId) {
        await updateEpisode(animeId, editingEpisodeId, {
          episodeNumber: epNumber,
          suffix: epSuffix,
          servers: validServers,
          subtitles,
        });
      } else {
        await createEpisode(animeId, {
          episodeNumber: epNumber,
          suffix: epSuffix,
          servers: validServers,
          subtitles,
        });
      }

      const [updatedEps] = await Promise.all([
        fetchEpisodes(animeId, true),
        onRefreshCatalog(),
      ]);
      setEpisodes(updatedEps);
      showToast('Si guul leh ayaa loo keydiyay!', 'success');

      if (mode === 'saveAndNext') {
        resetToNewEpisode(updatedEps);
      } else {
        resetToNewEpisode(updatedEps);
      }
    } catch {
      showToast('Khalad ayaa dhacay keydinta xalqadda.', 'error');
    } finally {
      setSavingMode(null);
    }
  };

  const handleDelete = async () => {
    if (!confirmDeleteEp) return;
    try {
      await deleteEpisode(animeId, confirmDeleteEp.id);
      if (editingEpisodeId === confirmDeleteEp.id) {
        setEditingEpisodeId(null);
      }
      setConfirmDeleteEp(null);
      const [updatedEps] = await Promise.all([
        fetchEpisodes(animeId, true),
        onRefreshCatalog(),
      ]);
      setEpisodes(updatedEps);
      resetToNewEpisode(updatedEps);
      showToast('Xalqadda waa la tirtiray!', 'success');
    } catch {
      showToast('Khalad ayaa dhacay tirtirista xalqadda.', 'error');
    }
  };

  return (
    <div className="min-h-screen bg-[#141B24] flex flex-col">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 h-14 bg-[#1F2A38] border-b border-white/10 px-2 sm:px-4 flex items-center gap-2">
        <button
          type="button"
          onClick={onBack}
          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-white hover:bg-white/5 shrink-0"
          aria-label="Dib u noqo"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="text-sm sm:text-base font-bold text-white truncate">
            Maaree Xalqadaha
          </h1>
          {anime && <p className="text-xs text-[#94A3B8] truncate">{anime.title}</p>}
        </div>
      </header>

      <main className="flex-1 w-full max-w-4xl mx-auto p-4 sm:p-6 space-y-6">
        {loading ? (
          <div className="space-y-4">
            <div className="h-56 rounded-xl bg-[#1F2A38] animate-pulse" />
            <div className="h-24 rounded-xl bg-[#1F2A38] animate-pulse" />
          </div>
        ) : (
          <>
            {/* Streamlined Add / Edit Episode Card */}
            <section className="bg-[#1F2A38] border border-white/10 rounded-xl p-4 sm:p-6 space-y-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-base font-bold text-white">
                  {editingEpisodeId
                    ? `Wax ka beddel Xalqadda : ${epNumber}`
                    : 'Ku dar Xalqad Cusub'}
                </h2>
                {editingEpisodeId && (
                  <button
                    type="button"
                    onClick={() => resetToNewEpisode(episodes)}
                    className="text-xs text-[#94A3B8] hover:text-white underline"
                  >
                    Jooji Wax-ka-beddelka
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Lambarka Xalqadda *
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={epNumber}
                    onChange={(e) => setEpNumber(Number(e.target.value))}
                    className="w-full min-h-[44px] px-3.5 rounded-lg bg-[#141B24] border border-white/10 text-white text-sm font-semibold tabular-nums focus:outline-none focus:border-[#0091EA]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Daba-raac Ikhtiyaari ah (tusaale: iyo tii u dambeysay)
                  </label>
                  <input
                    type="text"
                    value={epSuffix}
                    onChange={(e) => setEpSuffix(e.target.value)}
                    placeholder="iyo tii u dambeysay"
                    className="w-full min-h-[44px] px-3.5 rounded-lg bg-[#141B24] border border-white/10 text-white text-sm focus:outline-none focus:border-[#0091EA]"
                  />
                </div>
              </div>

              {/* Servers */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold text-[#94A3B8]">
                    Server-yada Muuqaalka ({servers.length})
                  </h3>
                  <button
                    type="button"
                    onClick={addServerRow}
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-3 rounded-lg bg-[#0091EA]/15 text-[#0091EA] text-xs font-semibold hover:bg-[#0091EA]/25"
                  >
                    <Plus className="w-4 h-4" />
                    Ku dar Server kale
                  </button>
                </div>

                {servers.map((srv, idx) => (
                  <div
                    key={srv.id}
                    className="p-4 rounded-xl bg-[#141B24] border border-white/10 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#94A3B8]">
                        Server #{idx + 1}
                      </span>
                      {servers.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setServers((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-xs text-[#EF4444] hover:underline"
                        >
                          Ka saar
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] text-[#94A3B8] mb-1">Magaca</label>
                        <input
                          type="text"
                          value={srv.name}
                          onChange={(e) => updateServerField(idx, 'name', e.target.value)}
                          placeholder="Server : ST"
                          className="w-full min-h-[42px] px-3 rounded-lg bg-[#1F2A38] border border-white/10 text-xs sm:text-sm text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-[#94A3B8] mb-1">Nooca</label>
                        <select
                          value={srv.type}
                          onChange={(e) =>
                            updateServerField(idx, 'type', e.target.value as 'direct' | 'embed')
                          }
                          className="w-full min-h-[42px] px-3 rounded-lg bg-[#1F2A38] border border-white/10 text-xs sm:text-sm text-white"
                        >
                          <option value="direct">Direct MP4/HLS</option>
                          <option value="embed">Embed URL</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] text-[#94A3B8] mb-1">Xaaladda</label>
                        <select
                          value={srv.status}
                          onChange={(e) =>
                            updateServerField(idx, 'status', e.target.value as 'active' | 'backup')
                          }
                          className="w-full min-h-[42px] px-3 rounded-lg bg-[#1F2A38] border border-white/10 text-xs sm:text-sm text-white"
                        >
                          <option value="active">Active (Asal)</option>
                          <option value="backup">Backup (Kayd)</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] text-[#94A3B8] mb-1">Video URL *</label>
                      <input
                        type="text"
                        inputMode="url"
                        value={srv.url}
                        onChange={(e) => {
                          const raw = e.target.value;
                          const hadIframe = /<iframe/i.test(raw);
                          const cleaned = extractCleanVideoUrl(raw);
                          setServers((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? {
                                    ...item,
                                    url: cleaned,
                                    type: hadIframe ? 'embed' : item.type,
                                  }
                                : item
                            )
                          );
                        }}
                        placeholder="https://... (mp4, m3u8, ama <iframe src='...'>)"
                        className="w-full min-h-[42px] px-3 rounded-lg bg-[#1F2A38] border border-white/10 text-xs sm:text-sm text-white"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] text-[#94A3B8] mb-1">
                        Linkiga Soo Dejinta (Download URL - Ikhtiyaari)
                      </label>
                      <input
                        type="url"
                        value={srv.downloadUrl || ''}
                        onChange={(e) => updateServerField(idx, 'downloadUrl', e.target.value)}
                        placeholder="https://..."
                        className="w-full min-h-[42px] px-3 rounded-lg bg-[#1F2A38] border border-white/10 text-xs sm:text-sm text-white"
                      />
                    </div>

                    <div className="space-y-2 pt-1">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] text-[#94A3B8]">
                          Tayooyin Dheeraad ah (1080p, 720p, 480p)
                        </span>
                        <button
                          type="button"
                          onClick={() => addQualityToServer(idx)}
                          className="text-xs text-[#0091EA] font-semibold hover:underline"
                        >
                          + Ku dar Tayo
                        </button>
                      </div>
                      {(srv.qualities || []).map((q, qIdx) => (
                        <div key={qIdx} className="flex items-center gap-2">
                          <input
                            type="text"
                            value={q.label}
                            onChange={(e) => updateQuality(idx, qIdx, 'label', e.target.value)}
                            placeholder="720p"
                            className="w-24 min-h-[38px] px-2.5 rounded-lg bg-[#1F2A38] border border-white/10 text-xs text-white"
                          />
                          <input
                            type="text"
                            inputMode="url"
                            value={q.url}
                            onChange={(e) => updateQuality(idx, qIdx, 'url', e.target.value)}
                            placeholder="https://..."
                            className="flex-1 min-h-[38px] px-2.5 rounded-lg bg-[#1F2A38] border border-white/10 text-xs text-white"
                          />
                          <button
                            type="button"
                            onClick={() => removeQuality(idx, qIdx)}
                            className="min-w-[36px] min-h-[36px] flex items-center justify-center text-[#94A3B8] hover:text-[#EF4444]"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              {/* Tarjumada / Captions (.srt / .vtt) */}
              <div className="space-y-3 pt-1">
                <div className="flex items-center gap-2">
                  <Captions className="w-4 h-4 text-[#0091EA]" />
                  <h3 className="text-xs font-bold text-[#94A3B8]">
                    Tarjumada / Captions (.srt / .vtt)
                  </h3>
                </div>

                <div className="grid grid-cols-1 gap-3">
                  {SUBTITLE_LANGUAGES.map((lang) => {
                    const track = subtitles[lang.code];
                    const hasContent = Boolean(track?.content?.trim());
                    const hasUrl = Boolean(track?.url?.trim());
                    const isAttached = hasContent || hasUrl;

                    return (
                      <div
                        key={lang.code}
                        className="p-3.5 rounded-xl bg-[#141B24] border border-white/10 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-xs sm:text-sm font-bold text-white">
                              {lang.label}
                            </span>
                            {isAttached && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#22C55E]/15 text-[#22C55E] text-[11px] font-semibold">
                                <Check className="w-3 h-3" />
                                La geliyay ✓
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            <label className="min-h-[36px] inline-flex items-center gap-1.5 px-3 rounded-lg bg-[#0091EA]/15 hover:bg-[#0091EA]/25 text-[#0091EA] text-xs font-semibold cursor-pointer">
                              <Upload className="w-3.5 h-3.5" />
                              <span>{hasContent ? 'Beddel Faylka' : 'Soo geli .srt / .vtt'}</span>
                              <input
                                type="file"
                                accept=".srt,.vtt,text/vtt,application/x-subrip,text/plain"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) {
                                    handleSubtitleFileUpload(lang.code, lang.label, f);
                                  }
                                  e.target.value = '';
                                }}
                                className="hidden"
                              />
                            </label>

                            {isAttached && (
                              <button
                                type="button"
                                onClick={() => handleClearSubtitle(lang.code)}
                                className="min-h-[36px] px-2.5 rounded-lg bg-[#EF4444]/10 hover:bg-[#EF4444]/20 text-[#EF4444] text-xs font-semibold"
                              >
                                Tirtir
                              </button>
                            )}
                          </div>
                        </div>

                        <input
                          type="text"
                          inputMode="url"
                          value={track?.url || ''}
                          onChange={(e) =>
                            handleSubtitleUrlChange(lang.code, lang.label, e.target.value)
                          }
                          placeholder="Ama geli linkiga .srt / .vtt (ikhtiyaari)"
                          className="w-full min-h-[40px] px-3 rounded-lg bg-[#1F2A38] border border-white/10 text-xs text-white placeholder:text-[#94A3B8]/60"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row gap-2.5 pt-2 justify-end">
                <button
                  type="button"
                  disabled={Boolean(savingMode)}
                  onClick={() => handleSave('save')}
                  className="min-h-[46px] px-5 rounded-lg bg-[#232F3E] hover:bg-[#2C3B4E] border border-white/10 text-white text-sm font-semibold disabled:opacity-60"
                >
                  {savingMode === 'save' ? 'Keydinayaa...' : 'Keydi Xalqadda'}
                </button>
                {!editingEpisodeId && (
                  <button
                    type="button"
                    disabled={Boolean(savingMode)}
                    onClick={() => handleSave('saveAndNext')}
                    className="min-h-[46px] px-5 rounded-lg bg-[#0091EA] hover:bg-[#1E88E5] text-white text-sm font-semibold disabled:opacity-60"
                  >
                    {savingMode === 'saveAndNext'
                      ? 'Keydinayaa...'
                      : 'Keydi & Ku dar Xalqad kale'}
                  </button>
                )}
              </div>
            </section>

            {/* Existing Episodes List */}
            <section className="space-y-3">
              <h3 className="text-sm font-bold text-white">
                Xalqadaha Horey u jiray ({episodes.length})
              </h3>
              {episodes.length === 0 ? (
                <div className="bg-[#1F2A38] border border-white/10 rounded-xl p-8 text-center space-y-2">
                  <Server className="w-9 h-9 text-[#94A3B8]/60 mx-auto" />
                  <p className="text-sm text-[#94A3B8]">
                    Wali wax xalqad ah looma darin anime-gan.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {episodes.map((ep) => (
                    <div
                      key={ep.id}
                      className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#1F2A38] border border-white/10"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white">
                          Xalqadda : {ep.episodeNumber} {ep.suffix}
                        </div>
                        <div className="text-xs text-[#94A3B8] mt-0.5">
                          {ep.servers?.length || 0} Server-yo · Qiimeyn:{' '}
                          {ep.averageRating > 0 ? ep.averageRating.toFixed(1) : '0.0'}
                          {ep.subtitles &&
                            Object.keys(ep.subtitles).filter(
                              (k) =>
                                ep.subtitles?.[k as SubtitleLang]?.content?.trim() ||
                                ep.subtitles?.[k as SubtitleLang]?.url?.trim()
                            ).length > 0 && (
                              <>
                                {' · '}
                                CC:{' '}
                                {Object.keys(ep.subtitles)
                                  .filter(
                                    (k) =>
                                      ep.subtitles?.[k as SubtitleLang]?.content?.trim() ||
                                      ep.subtitles?.[k as SubtitleLang]?.url?.trim()
                                  )
                                  .map((k) => k.toUpperCase())
                                  .join(', ')}
                              </>
                            )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEditEpisode(ep)}
                          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/5"
                          aria-label="Wax ka beddel xalqadda"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteEp(ep)}
                          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-[#94A3B8] hover:text-[#EF4444] hover:bg-[#EF4444]/10"
                          aria-label="Tirtir xalqadda"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>

      {/* Confirm Delete Episode */}
      {confirmDeleteEp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="max-w-sm w-full bg-[#1F2A38] border border-white/10 rounded-xl p-5 space-y-4">
            <h3 className="text-base font-bold text-white">Tirtir Xalqadda?</h3>
            <p className="text-sm text-[#94A3B8]">
              Ma hubtaa inaad tirtirto{' '}
              <strong className="text-white">Xalqadda : {confirmDeleteEp.episodeNumber}</strong>?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteEp(null)}
                className="min-h-[40px] px-4 rounded-lg bg-[#232F3E] text-white text-sm"
              >
                Ka noqo
              </button>
              <button
                type="button"
                onClick={handleDelete}
                className="min-h-[40px] px-4 rounded-lg bg-[#EF4444] text-white text-sm font-semibold"
              >
                Haa, Tirtir
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
