import React, { useMemo, useRef, useState } from 'react';
import { UploadTask } from 'firebase/storage';
import {
  ArrowLeft,
  Captions,
  Check,
  Clapperboard,
  HardDrive,
  Link2,
  Pause,
  Play,
  Plus,
  Shield,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { SafePosterImage } from '../components/SafePosterImage';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import {
  AnimeInput,
  createAnime,
  createEpisode,
  generateNewAnimeId,
} from '../lib/firestoreService';
import {
  formatFileSizeLabel,
  LargeVideoUploadProgress,
  MAX_MOVIE_UPLOAD_BYTES,
  startLargeVideoUpload,
  uploadAnimePoster,
} from '../lib/storageService';
import { parseSubtitles } from '../lib/subtitleParser';
import { extractCleanVideoUrl } from '../lib/videoUtils';
import {
  EpisodeSubtitles,
  FIELD_LIMITS,
  MAIN_CATEGORIES,
  MainCategory,
  ServerQuality,
  SOMALI_GENRES,
  SUBTITLE_LANGUAGES,
  SubtitleLang,
  VideoServer,
} from '../types/anime';

interface AdminMovieUploadPageProps {
  onBack: () => void;
  onRefreshCatalog: () => Promise<void>;
}

export const AdminMovieUploadPage: React.FC<AdminMovieUploadPageProps> = ({
  onBack,
  onRefreshCatalog,
}) => {
  const { isAdmin } = useAuth();
  const { showToast } = useToast();

  const targetMovieId = useMemo(() => generateNewAnimeId(), []);
  const uploadTaskRef = useRef<UploadTask | null>(null);

  // Movie metadata
  const [title, setTitle] = useState('');
  const [englishTitle, setEnglishTitle] = useState('');
  const [posterUrl, setPosterUrl] = useState('');
  const [synopsis, setSynopsis] = useState('');
  const [year, setYear] = useState(new Date().getFullYear());
  const [duration, setDuration] = useState('2s 15d');
  const [fileSizeTag, setFileSizeTag] = useState('3.5 GB · 1080p');
  const [ageRating, setAgeRating] = useState('13+');
  const [genres, setGenres] = useState<string[]>(['Ficil']);
  const [category, setCategory] = useState<MainCategory>('Hindi Films');
  const [trailerUrl, setTrailerUrl] = useState('');

  // Video source & servers
  const [sourceMode, setSourceMode] = useState<'url' | 'upload'>('url');
  const [primaryServerName, setPrimaryServerName] = useState('Server : Filim HD');
  const [primaryType, setPrimaryType] = useState<'direct' | 'embed'>('direct');
  const [primaryUrl, setPrimaryUrl] = useState('');
  const [downloadUrl, setDownloadUrl] = useState('');
  const [backupUrl, setBackupUrl] = useState('');
  const [qualities, setQualities] = useState<ServerQuality[]>([]);

  // Large video file upload state (up to 5GB)
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [uploadPaused, setUploadPaused] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<LargeVideoUploadProgress | null>(null);
  const [selectedVideoName, setSelectedVideoName] = useState('');

  // Subtitles
  const [subtitles, setSubtitles] = useState<EpisodeSubtitles>({});

  // Poster & Save
  const [uploadingPoster, setUploadingPoster] = useState(false);
  const [saving, setSaving] = useState(false);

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
      const url = await uploadAnimePoster(file, targetMovieId);
      setPosterUrl(url);
      showToast('Sawirka filimka waa la soo geliyay!', 'success');
    } catch {
      showToast('Sawirka lama soo gelin karin. Isticmaal URL ama hubi Storage.', 'error');
    } finally {
      setUploadingPoster(false);
      e.target.value = '';
    }
  };

  const handleLargeVideoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_MOVIE_UPLOAD_BYTES) {
      showToast('Faylku wuxuu ka weyn yahay xadka 5GB.', 'error');
      e.target.value = '';
      return;
    }

    setSelectedVideoName(file.name);
    setFileSizeTag(`${formatFileSizeLabel(file.size)} · HD`);
    setUploadingVideo(true);
    setUploadPaused(false);
    setUploadProgress({ bytesTransferred: 0, totalBytes: file.size, percent: 0 });

    const task = startLargeVideoUpload(file, targetMovieId, {
      onProgress: (p) => setUploadProgress(p),
      onComplete: (url) => {
        setUploadingVideo(false);
        setUploadPaused(false);
        setPrimaryType('direct');
        setPrimaryUrl(url);
        if (!downloadUrl.trim()) {
          setDownloadUrl(url);
        }
        uploadTaskRef.current = null;
        showToast('Filimka weyn si buuxda ayaa loo soo geliyay!', 'success');
      },
      onError: (err) => {
        const code = (err as { code?: string })?.code || '';
        setUploadingVideo(false);
        setUploadPaused(false);
        uploadTaskRef.current = null;
        if (code === 'storage/canceled') {
          showToast('Soo gelinta filimka waa la joojiyay.', 'info');
        } else if (code.includes('unauthorized')) {
          showToast(
            'Ogolaanshaha Storage ma furna ama qorshaha Firebase Blaze ayaa looga baahan yahay faylasha waaweyn. Ku dar linkiga Cloudflare R2.',
            'error'
          );
        } else {
          showToast('Soo gelinta faylka weyn way fashilantay. Isticmaal Cloudflare R2 link.', 'error');
        }
      },
    });
    uploadTaskRef.current = task;
    e.target.value = '';
  };

  const togglePauseUpload = () => {
    const task = uploadTaskRef.current;
    if (!task) return;
    if (uploadPaused) {
      task.resume();
      setUploadPaused(false);
    } else {
      task.pause();
      setUploadPaused(true);
    }
  };

  const cancelUpload = () => {
    uploadTaskRef.current?.cancel();
    uploadTaskRef.current = null;
    setUploadingVideo(false);
    setUploadPaused(false);
    setUploadProgress(null);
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
      showToast('Khalad ayaa dhacay akhrinta tarjumadda.', 'error');
    }
  };

  const handlePublishMovie = async () => {
    if (!title.trim()) {
      showToast('Fadlan geli magaca filimka.', 'error');
      return;
    }
    if (!posterUrl.trim()) {
      showToast('Fadlan geli sawirka poster-ka.', 'error');
      return;
    }
    const cleanMainUrl = extractCleanVideoUrl(primaryUrl);
    if (!cleanMainUrl) {
      showToast('Fadlan geli linkiga muuqaalka filimka ama sug inta uu upload-ku dhamaanayo.', 'error');
      return;
    }

    setSaving(true);
    try {
      const animePayload: AnimeInput = {
        title: title.trim(),
        englishTitle: englishTitle.trim(),
        posterUrl: posterUrl.trim(),
        synopsis: synopsis.trim(),
        status: 'Dhammaaday',
        type: category === 'Taxane' ? 'Musalsal' : 'Filim',
        season: 'Xagaaga',
        year: Number(year) || new Date().getFullYear(),
        episodeCount: 1,
        ageRating: ageRating.trim() || '13+',
        genres,
        source: category,
        duration: duration.trim() || '2s 15d',
        startDate: '',
        endDate: '',
        studio: '',
        malScore: 0,
        malVotes: 0,
        trailerUrl: trailerUrl.trim(),
        contentRating: {
          violence: 'Majiro',
          profanity: 'Majiro',
          inappropriate: 'Majiro',
          scary: 'Majiro',
          drugs: 'Majiro',
        },
      };

      const servers: VideoServer[] = [
        {
          id: `srv_${Date.now()}_main`,
          name: primaryServerName.trim() || 'Server : Filim HD',
          type: primaryType,
          url: cleanMainUrl,
          qualities: qualities.filter((q) => q.url.trim()),
          downloadUrl: extractCleanVideoUrl(downloadUrl),
          status: 'active',
        },
      ];

      const cleanBackup = extractCleanVideoUrl(backupUrl);
      if (cleanBackup) {
        servers.push({
          id: `srv_${Date.now()}_bak`,
          name: 'Server Kayd ah',
          type: 'direct',
          url: cleanBackup,
          qualities: [],
          downloadUrl: '',
          status: 'backup',
        });
      }

      const createdId = await createAnime(animePayload, targetMovieId);
      await createEpisode(createdId, {
        episodeNumber: 1,
        suffix: fileSizeTag.trim().slice(0, FIELD_LIMITS.SUFFIX_MAX) || 'Filim Buuxa',
        servers,
        subtitles,
      });

      await onRefreshCatalog();
      showToast('Filimka dheer si guul leh ayaa loo daabacay!', 'success');
      onBack();
    } catch {
      showToast('Khalad ayaa dhacay keydinta filimka.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#141B24] flex flex-col">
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
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-bold text-white truncate">
              Ku dar Filim Dheer (3.5GB+)
            </h1>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-4xl mx-auto p-4 sm:p-6 pb-28 space-y-5 text-sm">
        {/* Highlight Banner explaining 3.5GB+ Streaming */}
        <div className="bg-[#0091EA]/10 border border-[#0091EA]/30 rounded-xl p-4 flex items-start gap-3">
          <Clapperboard className="w-5 h-5 text-[#0091EA] shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs leading-relaxed text-[#CBD5E1]">
            <p className="font-bold text-white text-sm">
              Qaybta Filimada Dhaadheer (ilaa 3.5GB – 5GB)
            </p>
            <p>
              Halkan hal mar ayaad ku gelin kartaa macluumaadka filimka, faylka weyn (Cloudflare R2 ama Direct Upload ilaa 5GB), iyo tarjumada (`.srt`/`.vtt`). Muuqaalka H.264 MP4 wuxuu u shaqeeyaa si degdeg ah isagoon wada soo degsan.
            </p>
          </div>
        </div>

        {/* Poster + Basic Metadata */}
        <section className="bg-[#1F2A38] border border-white/10 rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row gap-4 items-start">
            <div className="w-24 sm:w-28 aspect-[2/3] rounded-lg bg-[#141B24] border border-white/10 overflow-hidden shrink-0">
              <SafePosterImage src={posterUrl} alt="Poster" lazy={false} iconClassName="w-7 h-7 opacity-70" />
            </div>
            <div className="flex-1 w-full space-y-3">
              <label className="block text-xs font-semibold text-[#94A3B8]">
                Sawirka Filimka (Poster URL ama Fayl) *
              </label>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="url"
                  value={posterUrl}
                  onChange={(e) => setPosterUrl(e.target.value)}
                  placeholder="https://..."
                  className="flex-1 min-h-[44px] px-3.5 rounded-lg bg-[#141B24] border border-white/10 text-white focus:outline-none focus:border-[#0091EA]"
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
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Magaca Filimka *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Tusaale: Oppenheimer (Af-Soomaali)"
                className="w-full min-h-[44px] px-3.5 rounded-lg bg-[#141B24] border border-white/10 text-white focus:outline-none focus:border-[#0091EA]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Magaca Ingiriiska
              </label>
              <input
                type="text"
                value={englishTitle}
                onChange={(e) => setEnglishTitle(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-lg bg-[#141B24] border border-white/10 text-white focus:outline-none focus:border-[#0091EA]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
              Sheekada Filimka (Af-Soomaali)
            </label>
            <textarea
              rows={3}
              value={synopsis}
              onChange={(e) => setSynopsis(e.target.value)}
              placeholder="Ku qor faahfaahinta filimka..."
              className="w-full p-3.5 rounded-lg bg-[#141B24] border border-white/10 text-white focus:outline-none focus:border-[#0091EA]"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Sanadka</label>
              <input
                type="number"
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="w-full min-h-[44px] px-3 rounded-lg bg-[#141B24] border border-white/10 text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Muddada Filimka</label>
              <input
                type="text"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                placeholder="2s 30d"
                className="w-full min-h-[44px] px-3 rounded-lg bg-[#141B24] border border-white/10 text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Cabbirka / Tayada</label>
              <input
                type="text"
                value={fileSizeTag}
                onChange={(e) => setFileSizeTag(e.target.value)}
                placeholder="3.5 GB · 1080p"
                className="w-full min-h-[44px] px-3 rounded-lg bg-[#141B24] border border-white/10 text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Da&apos;da</label>
              <input
                type="text"
                value={ageRating}
                onChange={(e) => setAgeRating(e.target.value)}
                placeholder="13+"
                className="w-full min-h-[44px] px-3 rounded-lg bg-[#141B24] border border-white/10 text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
              Qaybta Bogga Hore (Category) *
            </label>
            <div className="flex flex-wrap gap-2">
              {MAIN_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold border transition-colors ${
                    category === cat
                      ? 'bg-[#0091EA] border-[#0091EA] text-white'
                      : 'bg-[#141B24] border-white/10 text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
              Qaybaha (Genres)
            </label>
            <div className="flex flex-wrap gap-2">
              {SOMALI_GENRES.map((g) => {
                const active = genres.includes(g);
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() =>
                      setGenres((prev) =>
                        active ? prev.filter((x) => x !== g) : [...prev, g].slice(0, 15)
                      )
                    }
                    className={`min-h-[34px] px-3 rounded-lg text-xs font-medium border transition-colors ${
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
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
              Trailer URL (YouTube)
            </label>
            <input
              type="url"
              value={trailerUrl}
              onChange={(e) => setTrailerUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=..."
              className="w-full min-h-[44px] px-3.5 rounded-lg bg-[#141B24] border border-white/10 text-white"
            />
          </div>
        </section>

        {/* Video Upload / Cloudflare R2 Source (Up to 3.5GB - 5GB) */}
        <section className="bg-[#1F2A38] border border-white/10 rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <HardDrive className="w-4 h-4 text-[#0091EA]" />
                Faylka Filimka (ilaa 3.5GB / 5GB) *
              </h2>
              <p className="text-xs text-[#94A3B8]">
                Dooro inaad geliso linkiga Cloudflare R2/CDN ama aad toos u soo geliso fayl weyn.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-[#141B24]">
            <button
              type="button"
              onClick={() => setSourceMode('url')}
              className={`min-h-[42px] rounded-md text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
                sourceMode === 'url' ? 'bg-[#0091EA] text-white' : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <Link2 className="w-4 h-4" />
              Linkiga Cloudflare R2 / URL
            </button>
            <button
              type="button"
              onClick={() => setSourceMode('upload')}
              className={`min-h-[42px] rounded-md text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
                sourceMode === 'upload' ? 'bg-[#0091EA] text-white' : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <Upload className="w-4 h-4" />
              Soo Geli Fayl (ilaa 5GB)
            </button>
          </div>

          {sourceMode === 'upload' && (
            <div className="p-4 rounded-xl bg-[#141B24] border border-white/10 space-y-3">
              {!uploadingVideo ? (
                <label className="w-full min-h-[96px] border-2 border-dashed border-[#0091EA]/40 hover:border-[#0091EA] rounded-xl flex flex-col items-center justify-center gap-2 p-4 cursor-pointer transition-colors">
                  <Upload className="w-7 h-7 text-[#0091EA]" />
                  <span className="text-sm font-semibold text-white">
                    Taabo si aad u doorato faylka filimka (.mp4 / .mov / .m4v ilaa 5GB)
                  </span>
                  <span className="text-xs text-[#94A3B8]">
                    Waxaa la taliyay H.264 MP4 si uu uga shaqeeyo iPhone &amp; Android labadaba.
                  </span>
                  <input
                    type="file"
                    accept="video/*,.mp4,.m4v,.mov,.webm"
                    onChange={handleLargeVideoFile}
                    className="hidden"
                  />
                </label>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-white truncate">{selectedVideoName}</span>
                    <span className="text-[#0091EA] font-mono shrink-0">
                      {uploadProgress?.percent || 0}%
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-[#1F2A38] overflow-hidden">
                    <div
                      className="h-full bg-[#0091EA] transition-all duration-200"
                      style={{ width: `${uploadProgress?.percent || 0}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs text-[#94A3B8]">
                    <span>
                      {formatFileSizeLabel(uploadProgress?.bytesTransferred || 0)} /{' '}
                      {formatFileSizeLabel(uploadProgress?.totalBytes || 0)}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={togglePauseUpload}
                        className="px-3 py-1.5 rounded-md bg-[#232F3E] text-white inline-flex items-center gap-1"
                      >
                        {uploadPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                        {uploadPaused ? 'Sii Wad' : 'Haki'}
                      </button>
                      <button
                        type="button"
                        onClick={cancelUpload}
                        className="px-3 py-1.5 rounded-md bg-[#EF4444]/15 text-[#FCA5A5] inline-flex items-center gap-1"
                      >
                        <X className="w-3.5 h-3.5" />
                        Jooji
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Magaca Server-ka Koowaad
              </label>
              <input
                type="text"
                value={primaryServerName}
                onChange={(e) => setPrimaryServerName(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-lg bg-[#141B24] border border-white/10 text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Nooca</label>
              <select
                value={primaryType}
                onChange={(e) => setPrimaryType(e.target.value as 'direct' | 'embed')}
                className="w-full min-h-[42px] px-3 rounded-lg bg-[#141B24] border border-white/10 text-white"
              >
                <option value="direct">Toos ah (Direct MP4 / R2 / HLS .m3u8)</option>
                <option value="embed">Embed (Iframe)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
              Linkiga Muuqaalka Filimka *
            </label>
            <input
              type="url"
              value={primaryUrl}
              onChange={(e) => setPrimaryUrl(extractCleanVideoUrl(e.target.value))}
              placeholder="https://pub-....r2.dev/movie_3_5gb.mp4"
              className="w-full min-h-[44px] px-3.5 rounded-lg bg-[#141B24] border border-white/10 text-white focus:outline-none focus:border-[#0091EA]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Linkiga Soo Dejinta (Download URL)
              </label>
              <input
                type="url"
                value={downloadUrl}
                onChange={(e) => setDownloadUrl(extractCleanVideoUrl(e.target.value))}
                placeholder="https://..."
                className="w-full min-h-[42px] px-3 rounded-lg bg-[#141B24] border border-white/10 text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Linkiga Server Kayd ah (Backup - Ikhtiyaari)
              </label>
              <input
                type="url"
                value={backupUrl}
                onChange={(e) => setBackupUrl(extractCleanVideoUrl(e.target.value))}
                placeholder="https://..."
                className="w-full min-h-[42px] px-3 rounded-lg bg-[#141B24] border border-white/10 text-white"
              />
            </div>
          </div>

          {/* Quality variants */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#94A3B8]">
                Tayooyin Kale (1080p / 720p / 480p - Ikhtiyaari)
              </span>
              <button
                type="button"
                onClick={() =>
                  setQualities((prev) => [...prev, { label: '720p', url: '' }])
                }
                className="text-xs text-[#0091EA] hover:underline font-medium inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                Ku dar Tayo
              </button>
            </div>
            {qualities.map((q, idx) => (
              <div key={idx} className="flex gap-2">
                <input
                  type="text"
                  value={q.label}
                  onChange={(e) =>
                    setQualities((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item))
                    )
                  }
                  placeholder="720p"
                  className="w-24 min-h-[40px] px-2.5 rounded-lg bg-[#141B24] border border-white/10 text-xs text-white"
                />
                <input
                  type="url"
                  value={q.url}
                  onChange={(e) =>
                    setQualities((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, url: extractCleanVideoUrl(e.target.value) } : item
                      )
                    )
                  }
                  placeholder="https://..."
                  className="flex-1 min-h-[40px] px-2.5 rounded-lg bg-[#141B24] border border-white/10 text-xs text-white"
                />
                <button
                  type="button"
                  onClick={() => setQualities((prev) => prev.filter((_, i) => i !== idx))}
                  className="px-2.5 text-[#94A3B8] hover:text-[#EF4444]"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Subtitles (.srt / .vtt) */}
        <section className="bg-[#1F2A38] border border-white/10 rounded-xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Captions className="w-4 h-4 text-[#0091EA]" />
            <h2 className="text-sm font-bold text-white">
              Tarjumada Filimka / Captions (.srt / .vtt)
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {SUBTITLE_LANGUAGES.map((lang) => {
              const track = subtitles[lang.code];
              const hasTrack = Boolean(track?.content?.trim() || track?.url?.trim());
              return (
                <div
                  key={lang.code}
                  className="p-3 rounded-lg bg-[#141B24] border border-white/10 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white">{lang.label}</span>
                    {hasTrack && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 text-[11px] font-semibold">
                        <Check className="w-3 h-3" />
                        La geliyay ✓
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="flex-1 min-h-[38px] px-3 rounded-md bg-[#232F3E] hover:bg-[#2C3B4E] border border-white/10 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer">
                      <Upload className="w-3.5 h-3.5 text-[#0091EA]" />
                      Soo geli .srt/.vtt
                      <input
                        type="file"
                        accept=".srt,.vtt,text/vtt,text/plain"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleSubtitleFileUpload(lang.code, lang.label, f);
                          e.target.value = '';
                        }}
                        className="hidden"
                      />
                    </label>
                    {hasTrack && (
                      <button
                        type="button"
                        onClick={() =>
                          setSubtitles((prev) => {
                            const copy = { ...prev };
                            delete copy[lang.code];
                            return copy;
                          })
                        }
                        className="min-h-[38px] px-2.5 rounded-md bg-[#EF4444]/10 text-[#FCA5A5] text-xs font-semibold"
                      >
                        Tirtir
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <div className="sticky bottom-0 z-20 bg-[#18212D] border-t border-white/10 p-3 sm:p-4">
        <div className="max-w-4xl mx-auto flex justify-end gap-3">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[46px] px-5 rounded-lg bg-[#232F3E] border border-white/10 text-white text-sm font-semibold"
          >
            Ka noqo
          </button>
          <button
            type="button"
            disabled={saving || uploadingPoster || uploadingVideo}
            onClick={handlePublishMovie}
            className="min-h-[46px] px-6 rounded-lg bg-[#0091EA] hover:bg-[#1E88E5] text-white text-sm font-semibold disabled:opacity-60"
          >
            {saving ? 'Daabacayaa...' : 'Daabac Filimka Hadda'}
          </button>
        </div>
      </div>
    </div>
  );
};
