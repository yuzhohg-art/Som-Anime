import React, { useCallback, useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  ArrowLeft,
  Download,
  Lock,
  Unlock,
  Maximize,
  Minimize,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Settings,
  Gauge,
  Captions,
  AlertCircle,
  ExternalLink,
  Loader2,
  SkipForward,
} from 'lucide-react';
import {
  fetchAnimeById,
  fetchEpisodeById,
  fetchEpisodes,
  getLocalWatchedMap,
  toggleLocalWatched,
  toggleUserWatchedEpisode,
} from '../lib/firestoreService';
import {
  extractCleanVideoUrl,
  isEmbedServerOrUrl,
  isHlsStreamUrl,
  normalizeEmbedUrl,
  resolveServerUrl,
} from '../lib/videoUtils';
import { findActiveCueText, parseSubtitles, SubtitleCue } from '../lib/subtitleParser';
import {
  getEpisodeSavedProgress,
  removeWatchProgress,
  saveWatchProgress,
} from '../lib/watchProgress';
import { Anime, AppView, Episode, SUBTITLE_LANGUAGES, SubtitleLang, VideoServer } from '../types/anime';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';

const SUBTITLE_PREF_KEY = 'som_anime_subtitle_lang_v1';

interface VideoPlayerPageProps {
  animeId: string;
  episodeId: string;
  serverId: string;
  onBack: () => void;
  onNavigate?: (view: AppView) => void;
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '00:00';
  const total = Math.floor(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export const VideoPlayerPage: React.FC<VideoPlayerPageProps> = ({
  animeId,
  episodeId,
  serverId,
  onBack,
  onNavigate,
}) => {
  const { user, isVerified } = useAuth();
  const { showToast } = useToast();

  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const seekTrackRef = useRef<HTMLDivElement>(null);
  const hideTimerRef = useRef<number | null>(null);
  const lockTimerRef = useRef<number | null>(null);
  const tapTimeoutRef = useRef<number | null>(null);
  const seekIndicatorTimerRef = useRef<number | null>(null);
  const landscapeTimerRef = useRef<number | null>(null);
  const lastTapRef = useRef<{ time: number; zone: 'left' | 'center' | 'right' } | null>(null);
  const autoFsAttemptedRef = useRef(false);
  const wasNativeFsRef = useRef(false);
  const userPausedRef = useRef(false);
  const hasStartedPlaybackRef = useRef(false);
  const autoPlayBlockedRef = useRef(false);
  const resumeTargetRef = useRef<number>(0);
  const lastSavedAtRef = useRef<number>(0);
  const autoWatchedDoneRef = useRef<boolean>(false);

  const [anime, setAnime] = useState<Anime | null>(null);
  const [episode, setEpisode] = useState<Episode | null>(null);
  const [nextEpisode, setNextEpisode] = useState<Episode | null>(null);
  const [server, setServer] = useState<VideoServer | null>(null);
  const [loading, setLoading] = useState(true);
  const [endedPromptVisible, setEndedPromptVisible] = useState(false);

  const [activeUrl, setActiveUrl] = useState('');
  const [activeQualityLabel, setActiveQualityLabel] = useState('Caadi');

  // Player state
  const [playing, setPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [bufferedPct, setBufferedPct] = useState(0);
  const [draggingSeek, setDraggingSeek] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [locked, setLocked] = useState(false);
  const [lockHintVisible, setLockHintVisible] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isNativeLandscape, setIsNativeLandscape] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth > window.innerHeight : false
  );
  const [forceRotatedLandscape, setForceRotatedLandscape] = useState(false);
  const [seekIndicator, setSeekIndicator] = useState<{
    side: 'left' | 'right';
    total: number;
  } | null>(null);
  const [hasError, setHasError] = useState(false);
  const [errorDetails, setErrorDetails] = useState('');
  const [retryCount, setRetryCount] = useState(0);

  // Menus
  const [speedMenuOpen, setSpeedMenuOpen] = useState(false);
  const [qualityMenuOpen, setQualityMenuOpen] = useState(false);
  const [captionsMenuOpen, setCaptionsMenuOpen] = useState(false);

  // Subtitles
  const [activeSubtitleLang, setActiveSubtitleLang] = useState<SubtitleLang | 'off'>('off');
  const [subtitleCues, setSubtitleCues] = useState<SubtitleCue[]>([]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setHasError(false);
    setErrorDetails('');
    setServer(null);
    setNextEpisode(null);
    setEndedPromptVisible(false);
    setActiveUrl('');
    autoWatchedDoneRef.current = false;

    try {
      const [a, ep, allEps] = await Promise.all([
        fetchAnimeById(animeId),
        fetchEpisodeById(animeId, episodeId),
        fetchEpisodes(animeId).catch(() => [] as Episode[]),
      ]);
      setAnime(a);
      setEpisode(ep);

      if (ep && allEps.length > 0) {
        const asc = [...allEps].sort((x, y) => x.episodeNumber - y.episodeNumber);
        const idx = asc.findIndex((item) => item.id === ep.id);
        if (idx >= 0 && idx < asc.length - 1) {
          setNextEpisode(asc[idx + 1]);
        }
      }

      const saved = getEpisodeSavedProgress(animeId, episodeId);
      resumeTargetRef.current = saved && saved.currentTime > 15 ? saved.currentTime : 0;

      // Pick default or remembered subtitle language
      const hasTrack = (lang: SubtitleLang) =>
        Boolean(
          ep?.subtitles?.[lang]?.content?.trim() || ep?.subtitles?.[lang]?.url?.trim()
        );
      let savedPref: string | null = null;
      try {
        savedPref = localStorage.getItem(SUBTITLE_PREF_KEY);
      } catch {
        savedPref = null;
      }
      if (savedPref === 'off') {
        setActiveSubtitleLang('off');
      } else if (
        (savedPref === 'so' || savedPref === 'en' || savedPref === 'ar') &&
        hasTrack(savedPref)
      ) {
        setActiveSubtitleLang(savedPref);
      } else if (hasTrack('so')) {
        setActiveSubtitleLang('so');
      } else {
        const firstAvailable = SUBTITLE_LANGUAGES.find((l) => hasTrack(l.code));
        setActiveSubtitleLang(firstAvailable ? firstAvailable.code : 'off');
      }

      const found =
        ep?.servers?.find((s) => s.id === serverId) ||
        (/^\d+$/.test(serverId) ? ep?.servers?.[Number(serverId)] : undefined) ||
        ep?.servers?.[0] ||
        null;
      setServer(found);
      if (found) {
        const resolved = resolveServerUrl(
          found as VideoServer & { videoUrl?: string }
        );
        setActiveUrl(resolved);
        setActiveQualityLabel('Caadi');
        if (!resolved) {
          setHasError(true);
          setErrorDetails('URL-ka server-kan waa madhan yahay');
        }
      }
    } catch (err) {
      setHasError(true);
      setErrorDetails((err as Error)?.message || 'Firestore fetch failed');
      showToast('Khalad ayaa dhacay soo dejinta muuqaalka.', 'error');
    } finally {
      setLoading(false);
    }
  }, [animeId, episodeId, serverId, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const cleanActiveUrl = extractCleanVideoUrl(activeUrl);
  const isEmbed = server ? isEmbedServerOrUrl(server, cleanActiveUrl) : false;
  const isHls = !isEmbed && isHlsStreamUrl(cleanActiveUrl);
  const useHlsJs = isHls && Hls.isSupported();
  const isReadyToPlay = !loading && Boolean(server && anime && episode && cleanActiveUrl);

  // Reset player state whenever activeUrl or selected server changes
  useEffect(() => {
    setHasError(false);
    setErrorDetails('');
    setPlaying(false);
    setIsBuffering(false);
    setCurrentTime(0);
    setDuration(0);
    setBufferedPct(0);
    userPausedRef.current = false;
    hasStartedPlaybackRef.current = false;
    autoPlayBlockedRef.current = false;
  }, [activeUrl, server]);

  // Attempt immediate streaming playback as soon as player enters with a valid direct/HLS source
  useEffect(() => {
    if (!isReadyToPlay || isEmbed || !videoRef.current) return;
    const v = videoRef.current;
    if (v.paused && !userPausedRef.current && !hasStartedPlaybackRef.current && !autoPlayBlockedRef.current) {
      v.play().catch(() => {
        autoPlayBlockedRef.current = true;
        setPlaying(false);
        setIsBuffering(false);
        if (!locked) setControlsVisible(true);
      });
    }
  }, [isReadyToPlay, isEmbed, cleanActiveUrl, locked]);

  // Only initialize hls.js after data finished loading and URL contains .m3u8
  useEffect(() => {
    if (!isReadyToPlay || !useHlsJs || !videoRef.current) return;

    const video = videoRef.current;
    const hls = new Hls();
    hls.loadSource(cleanActiveUrl);
    hls.attachMedia(video);
    hls.on(Hls.Events.ERROR, (_evt, data) => {
      if (data.fatal) {
        setHasError(true);
        setIsBuffering(false);
        setErrorDetails(`HLS ${data.type}: ${data.details}`);
      }
    });

    return () => {
      hls.destroy();
    };
  }, [isReadyToPlay, cleanActiveUrl, useHlsJs, retryCount]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  // Non-blocking subtitle parsing & fetching (never delays initial video streaming)
  useEffect(() => {
    if (activeSubtitleLang === 'off' || !episode?.subtitles) {
      setSubtitleCues([]);
      return;
    }
    const track = episode.subtitles[activeSubtitleLang];
    if (!track) {
      setSubtitleCues([]);
      return;
    }
    if (track.content && track.content.trim()) {
      const content = track.content;
      const timer = window.setTimeout(() => {
        setSubtitleCues(parseSubtitles(content));
      }, 0);
      return () => window.clearTimeout(timer);
    }
    if (track.url && track.url.trim()) {
      const controller = new AbortController();
      fetch(track.url.trim(), { signal: controller.signal })
        .then((res) => {
          if (!res.ok) throw new Error('Subtitle fetch failed');
          return res.text();
        })
        .then((txt) => {
          setSubtitleCues(parseSubtitles(txt));
        })
        .catch((err) => {
          if ((err as { name?: string })?.name === 'AbortError') return;
          setSubtitleCues([]);
          showToast('Tarjumadda lama soo dejin karin.', 'error');
        });
      return () => controller.abort();
    }
    setSubtitleCues([]);
  }, [activeSubtitleLang, episode, showToast]);

  // Track native landscape orientation and prevent double rotation
  useEffect(() => {
    const syncOrientation = () => {
      const native = window.innerWidth > window.innerHeight;
      setIsNativeLandscape(native);
      if (native) {
        setForceRotatedLandscape(false);
      }
    };
    syncOrientation();
    window.addEventListener('resize', syncOrientation);
    window.addEventListener('orientationchange', syncOrientation);
    return () => {
      window.removeEventListener('resize', syncOrientation);
      window.removeEventListener('orientationchange', syncOrientation);
    };
  }, []);

  const enterFullscreenAndLandscape = useCallback(async () => {
    if (landscapeTimerRef.current) {
      window.clearTimeout(landscapeTimerRef.current);
      landscapeTimerRef.current = null;
    }

    const el = containerRef.current as (HTMLDivElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    }) | null;
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
    };
    try {
      const activeFs = doc.fullscreenElement || doc.webkitFullscreenElement;
      if (!activeFs && el) {
        if (el.requestFullscreen) {
          await el.requestFullscreen();
        } else if (el.webkitRequestFullscreen) {
          await el.webkitRequestFullscreen();
        }
      }
    } catch {
      // Ignore if fullscreen is blocked inside preview iframe or requires fresh gesture
    }
    try {
      const ori = screen.orientation as ScreenOrientation & {
        lock?: (orientation: string) => Promise<void>;
      };
      await ori?.lock?.('landscape');
    } catch {
      // Ignore if orientation lock is unsupported or blocked
    }

    landscapeTimerRef.current = window.setTimeout(() => {
      landscapeTimerRef.current = null;
      if (window.innerWidth < window.innerHeight) {
        setForceRotatedLandscape(true);
      } else {
        setForceRotatedLandscape(false);
      }
    }, 150);
  }, []);

  const exitFullscreenAndUnlock = useCallback(async () => {
    if (landscapeTimerRef.current) {
      window.clearTimeout(landscapeTimerRef.current);
      landscapeTimerRef.current = null;
    }
    setForceRotatedLandscape(false);

    try {
      const ori = screen.orientation as ScreenOrientation & { unlock?: () => void };
      ori?.unlock?.();
    } catch {
      // ignore
    }
    try {
      const doc = document as Document & {
        webkitFullscreenElement?: Element | null;
        webkitExitFullscreen?: () => Promise<void> | void;
      };
      if (doc.fullscreenElement && doc.exitFullscreen) {
        await doc.exitFullscreen();
      } else if (doc.webkitFullscreenElement && doc.webkitExitFullscreen) {
        await doc.webkitExitFullscreen();
      }
    } catch {
      // ignore
    }
  }, []);

  const handleBack = async () => {
    if (videoRef.current) {
      persistProgress(videoRef.current, true);
    }
    await exitFullscreenAndUnlock();
    onBack();
  };

  useEffect(() => {
    const onFsChange = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      const active = Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
      setIsFullscreen(active);
      if (active) {
        wasNativeFsRef.current = true;
      } else if (wasNativeFsRef.current) {
        wasNativeFsRef.current = false;
        setForceRotatedLandscape(false);
        try {
          const ori = screen.orientation as ScreenOrientation & { unlock?: () => void };
          ori?.unlock?.();
        } catch {
          // ignore
        }
      }
    };
    onFsChange();
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
    };
  }, []);

  useEffect(() => {
    if (isReadyToPlay && !autoFsAttemptedRef.current) {
      autoFsAttemptedRef.current = true;
      enterFullscreenAndLandscape();
    }
  }, [isReadyToPlay, enterFullscreenAndLandscape]);

  useEffect(() => {
    return () => {
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
      if (lockTimerRef.current) window.clearTimeout(lockTimerRef.current);
      if (tapTimeoutRef.current) window.clearTimeout(tapTimeoutRef.current);
      if (seekIndicatorTimerRef.current) window.clearTimeout(seekIndicatorTimerRef.current);
      if (landscapeTimerRef.current) window.clearTimeout(landscapeTimerRef.current);
      exitFullscreenAndUnlock();
    };
  }, [exitFullscreenAndUnlock]);

  const scheduleHideControls = useCallback(() => {
    if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    if (
      playing &&
      controlsVisible &&
      !locked &&
      !speedMenuOpen &&
      !qualityMenuOpen &&
      !captionsMenuOpen &&
      !draggingSeek
    ) {
      hideTimerRef.current = window.setTimeout(() => {
        setControlsVisible(false);
      }, 3500);
    }
  }, [
    playing,
    controlsVisible,
    locked,
    speedMenuOpen,
    qualityMenuOpen,
    captionsMenuOpen,
    draggingSeek,
  ]);

  useEffect(() => {
    scheduleHideControls();
    return () => {
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    };
  }, [scheduleHideControls]);

  const showLockHintBriefly = useCallback(() => {
    if (lockTimerRef.current) window.clearTimeout(lockTimerRef.current);
    setLockHintVisible(true);
    lockTimerRef.current = window.setTimeout(() => {
      setLockHintVisible(false);
    }, 2800);
  }, []);

  const syncDuration = (v: HTMLVideoElement) => {
    if (Number.isFinite(v.duration) && v.duration > 0) {
      setDuration(v.duration);
    }
  };

  const persistProgress = useCallback(
    (v: HTMLVideoElement, force = false) => {
      if (!anime || !episode || !server) return;
      const ct = v.currentTime || 0;
      const dur = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 0;
      const now = Date.now();
      if (!force && now - lastSavedAtRef.current < 4000) return;
      lastSavedAtRef.current = now;

      if (ct >= 10) {
        saveWatchProgress({
          animeId: anime.id,
          animeTitle: anime.title,
          animePosterUrl: anime.posterUrl,
          animeType: anime.type,
          episodeId: episode.id,
          episodeNumber: episode.episodeNumber,
          serverId: server.id,
          currentTime: ct,
          duration: dur,
        });
      }

      // Auto-mark episode watched once playback passes 88%
      if (!autoWatchedDoneRef.current && dur > 30 && ct / dur >= 0.88) {
        autoWatchedDoneRef.current = true;
        const map = getLocalWatchedMap();
        if (!map[`${anime.id}_${episode.id}`]) {
          toggleLocalWatched(anime.id, episode.id);
        }
        if (user && isVerified) {
          toggleUserWatchedEpisode(user.uid, anime.id, episode.id, true).catch(() => {});
        }
      }
    },
    [anime, episode, server, user, isVerified]
  );

  const applyPendingResume = useCallback(
    (v: HTMLVideoElement) => {
      const target = resumeTargetRef.current;
      if (!target || target <= 15) return;
      const dur = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 0;
      if (dur > 0 && target < dur - 20) {
        try {
          v.currentTime = target;
          setCurrentTime(target);
          resumeTargetRef.current = 0;
          showToast(`Waxaa laga sii waday ${formatTime(target)}`, 'info');
        } catch {
          // wait until next metadata/canplay event
        }
      }
    },
    [showToast]
  );

  const handleGoNextEpisode = useCallback(() => {
    if (!nextEpisode || !anime) return;
    if (videoRef.current) {
      persistProgress(videoRef.current, true);
    }
    const matchingSrv =
      nextEpisode.servers?.find((s) => s.id === server?.id || s.name === server?.name) ||
      nextEpisode.servers?.[0];

    if (onNavigate && matchingSrv) {
      onNavigate({
        name: 'player',
        animeId: anime.id,
        episodeId: nextEpisode.id,
        serverId: matchingSrv.id,
      });
    } else if (onNavigate) {
      onNavigate({
        name: 'episode',
        animeId: anime.id,
        episodeId: nextEpisode.id,
      });
    }
  }, [nextEpisode, anime, server, onNavigate, persistProgress]);

  const updateBuffered = (v: HTMLVideoElement) => {
    const dur = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 0;
    if (!dur || !v.buffered || v.buffered.length === 0) {
      setBufferedPct(0);
      return;
    }
    const ct = v.currentTime || 0;
    let end = 0;
    for (let i = 0; i < v.buffered.length; i++) {
      const start = v.buffered.start(i);
      const rangeEnd = v.buffered.end(i);
      if (ct >= start && ct <= rangeEnd) {
        end = rangeEnd;
        break;
      }
      if (rangeEnd > end) {
        end = rangeEnd;
      }
    }
    setBufferedPct(Math.min(100, Math.max(0, (end / dur) * 100)));
  };

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      userPausedRef.current = false;
      autoPlayBlockedRef.current = false;
      enterFullscreenAndLandscape();
      if (v.readyState < 3) {
        setIsBuffering(true);
      }
      v.play().catch((err: unknown) => {
        setIsBuffering(false);
        const name = (err as { name?: string })?.name || '';
        if (name !== 'AbortError') {
          showToast('Guji badhanka Play mar kale si aad u daawato.', 'info');
        }
      });
    } else {
      userPausedRef.current = true;
      setIsBuffering(false);
      v.pause();
    }
    setControlsVisible(true);
    scheduleHideControls();
  };

  const seekBy = (delta: number, keepControlsOpen = true) => {
    const v = videoRef.current;
    if (!v) return;
    const maxDur = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : Number.MAX_SAFE_INTEGER;
    const next = Math.max(0, Math.min(maxDur, v.currentTime + delta));
    v.currentTime = next;
    setCurrentTime(next);
    if (keepControlsOpen) {
      setControlsVisible(true);
      scheduleHideControls();
    } else if (controlsVisible) {
      scheduleHideControls();
    }
  };

  const triggerDoubleTapSeek = (side: 'left' | 'right') => {
    const delta = side === 'left' ? -10 : 10;
    seekBy(delta, false);
    setSeekIndicator((prev) => ({
      side,
      total: prev && prev.side === side ? prev.total + 10 : 10,
    }));
    if (seekIndicatorTimerRef.current) window.clearTimeout(seekIndicatorTimerRef.current);
    seekIndicatorTimerRef.current = window.setTimeout(() => {
      setSeekIndicator(null);
    }, 750);
  };

  const handleSurfaceTap = (e: React.MouseEvent<HTMLDivElement>) => {
    if (speedMenuOpen || qualityMenuOpen || captionsMenuOpen) {
      setSpeedMenuOpen(false);
      setQualityMenuOpen(false);
      setCaptionsMenuOpen(false);
      scheduleHideControls();
      return;
    }

    if (locked) {
      if (lockHintVisible) {
        if (lockTimerRef.current) window.clearTimeout(lockTimerRef.current);
        setLockHintVisible(false);
      } else {
        showLockHintBriefly();
      }
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const relX = forceRotatedLandscape
      ? (e.clientY - rect.top) / (rect.height || 1)
      : (e.clientX - rect.left) / (rect.width || 1);
    const zone: 'left' | 'center' | 'right' =
      relX < 0.35 ? 'left' : relX > 0.65 ? 'right' : 'center';

    const now = Date.now();
    const prev = lastTapRef.current;

    if (zone !== 'center' && prev && prev.zone === zone && now - prev.time < 300) {
      if (tapTimeoutRef.current) {
        window.clearTimeout(tapTimeoutRef.current);
        tapTimeoutRef.current = null;
      }
      lastTapRef.current = { time: now, zone };
      triggerDoubleTapSeek(zone);
      return;
    }

    lastTapRef.current = { time: now, zone };

    if (zone === 'center') {
      if (tapTimeoutRef.current) {
        window.clearTimeout(tapTimeoutRef.current);
        tapTimeoutRef.current = null;
      }
      setControlsVisible((v) => !v);
      return;
    }

    if (tapTimeoutRef.current) window.clearTimeout(tapTimeoutRef.current);
    tapTimeoutRef.current = window.setTimeout(() => {
      tapTimeoutRef.current = null;
      setControlsVisible((v) => !v);
    }, 230);
  };

  const updateSeekFromPointer = (clientX: number, clientY: number) => {
    const track = seekTrackRef.current;
    const v = videoRef.current;
    if (!track || !v) return;
    const rect = track.getBoundingClientRect();
    const rawRatio = forceRotatedLandscape
      ? (clientY - rect.top) / (rect.height || 1)
      : (clientX - rect.left) / (rect.width || 1);
    const ratio = Math.max(0, Math.min(1, rawRatio));
    const maxDur = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : duration;
    if (maxDur > 0) {
      const nextTime = ratio * maxDur;
      v.currentTime = nextTime;
      setCurrentTime(nextTime);
    }
    scheduleHideControls();
  };

  const toggleFullscreen = async () => {
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
    };
    const activeFs = doc.fullscreenElement || doc.webkitFullscreenElement;
    if (!activeFs && !forceRotatedLandscape) {
      await enterFullscreenAndLandscape();
    } else {
      await exitFullscreenAndUnlock();
    }
  };

  const handleDownload = () => {
    if (!server) return;
    const dl = server.downloadUrl || (!isEmbed ? activeUrl : '');
    if (!dl) {
      showToast('Linki soo dejin ah looma hayo server-kan.', 'info');
      return;
    }
    const a = document.createElement('a');
    a.href = dl;
    a.download = `${anime?.title || 'kp-movies'}-ep-${episode?.episodeNumber || 1}`;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center text-white text-sm">
        Soo dejinta muuqaalka...
      </div>
    );
  }

  if (!server || !anime || !episode) {
    return (
      <div className="min-h-screen bg-[#141B24] flex flex-col items-center justify-center p-6 text-center space-y-4">
        <AlertCircle className="w-10 h-10 text-[#EF4444]" />
        <p className="text-base font-bold text-white">Server-ka lama helin</p>
        <button
          type="button"
          onClick={handleBack}
          className="px-5 py-2.5 rounded-lg bg-[#0091EA] text-white text-sm font-semibold"
        >
          Ku noqo server-yada
        </button>
      </div>
    );
  }

  const isLandscapeLayout = forceRotatedLandscape || isNativeLandscape;
  const isExpanded = isFullscreen || forceRotatedLandscape;

  const rotatedContainerStyle: React.CSSProperties | undefined = forceRotatedLandscape
    ? {
        position: 'fixed',
        top: '50%',
        left: '50%',
        width: '100dvh',
        height: '100dvw',
        transform: 'translate(-50%, -50%) rotate(90deg)',
        transformOrigin: 'center center',
        zIndex: 9999,
        background: 'black',
      }
    : undefined;

  // Embed iframe mode (only after data loaded and activeUrl is non-empty)
  if (isReadyToPlay && isEmbed) {
    const embedSrc = normalizeEmbedUrl(cleanActiveUrl);
    return (
      <div
        ref={containerRef}
        style={rotatedContainerStyle}
        className={
          forceRotatedLandscape
            ? 'flex flex-col overflow-hidden'
            : 'h-[100dvh] bg-black flex flex-col'
        }
      >
        <header className="h-12 sm:h-14 bg-[#1F2A38] border-b border-white/10 px-2 sm:px-4 flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={handleBack}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-white hover:bg-white/5 rounded-lg"
            aria-label="Dib u noqo"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <div className="text-center min-w-0 flex-1">
            <h1 className="text-sm sm:text-base font-bold text-white truncate">{anime.title}</h1>
            <p className="text-xs text-[#94A3B8]">
              Xalqadda : {episode.episodeNumber} · {server.name}
            </p>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {server.downloadUrl && (
              <button
                type="button"
                onClick={handleDownload}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center text-white hover:bg-white/5 rounded-lg"
                aria-label="Soo Dejiso"
              >
                <Download className="w-5 h-5" />
              </button>
            )}
            <button
              type="button"
              onClick={toggleFullscreen}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center text-white hover:bg-white/5 rounded-lg"
              aria-label="Shaashad buuxda / Jiif"
            >
              {isExpanded ? <Minimize className="w-5 h-5" /> : <Maximize className="w-5 h-5" />}
            </button>
          </div>
        </header>

        <div className="flex-1 w-full bg-black relative">
          <iframe
            src={embedSrc}
            title={`${anime.title} Xalqadda ${episode.episodeNumber}`}
            className="w-full h-full border-0 object-contain"
            allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
            allowFullScreen
          />
        </div>
      </div>
    );
  }

  const availableSubtitles = SUBTITLE_LANGUAGES.filter((lang) =>
    Boolean(
      episode?.subtitles?.[lang.code]?.content?.trim() ||
        episode?.subtitles?.[lang.code]?.url?.trim()
    )
  );
  const activeSubtitleText =
    activeSubtitleLang !== 'off' ? findActiveCueText(subtitleCues, currentTime) : '';

  const selectSubtitleLang = (lang: SubtitleLang | 'off') => {
    setActiveSubtitleLang(lang);
    try {
      localStorage.setItem(SUBTITLE_PREF_KEY, lang);
    } catch {
      // ignore storage errors
    }
    setCaptionsMenuOpen(false);
    scheduleHideControls();
  };

  const progressPct = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  return (
    <div
      ref={containerRef}
      style={rotatedContainerStyle}
      onMouseMove={() => {
        if (!locked && controlsVisible) {
          scheduleHideControls();
        }
      }}
      className={
        forceRotatedLandscape
          ? 'overflow-hidden select-none flex items-center justify-center touch-manipulation'
          : 'relative w-full h-[100dvh] bg-black overflow-hidden select-none flex items-center justify-center touch-manipulation'
      }
    >
      {/* HTML5 Video Element — only rendered when data is loaded & cleanActiveUrl is non-empty */}
      {isReadyToPlay && (
        <video
          key={`${cleanActiveUrl}_${retryCount}`}
          ref={videoRef}
          src={useHlsJs ? undefined : cleanActiveUrl}
          controls={false}
          playsInline
          preload="auto"
          onPlay={() => {
            setPlaying(true);
            setEndedPromptVisible(false);
            hasStartedPlaybackRef.current = true;
          }}
          onPlaying={() => {
            setPlaying(true);
            setEndedPromptVisible(false);
            setIsBuffering(false);
            hasStartedPlaybackRef.current = true;
          }}
          onWaiting={(e) => {
            if (!e.currentTarget.paused) {
              setIsBuffering(true);
            }
          }}
          onSeeking={(e) => {
            if (!e.currentTarget.paused && e.currentTarget.readyState < 3) {
              setIsBuffering(true);
            }
          }}
          onSeeked={() => setIsBuffering(false)}
          onPause={(e) => {
            setPlaying(false);
            setIsBuffering(false);
            persistProgress(e.currentTarget, true);
            if (!locked) setControlsVisible(true);
          }}
          onEnded={() => {
            setPlaying(false);
            setIsBuffering(false);
            if (anime && episode) {
              removeWatchProgress(anime.id, episode.id);
            }
            if (nextEpisode && onNavigate) {
              setEndedPromptVisible(true);
            }
            if (!locked) setControlsVisible(true);
          }}
          onCanPlay={(e) => {
            const v = e.currentTarget;
            setHasError(false);
            setErrorDetails('');
            setIsBuffering(false);
            syncDuration(v);
            updateBuffered(v);
            applyPendingResume(v);
            if (v.paused && !userPausedRef.current && !hasStartedPlaybackRef.current && !autoPlayBlockedRef.current) {
              v.play().catch(() => {
                autoPlayBlockedRef.current = true;
                setPlaying(false);
                setIsBuffering(false);
                if (!locked) setControlsVisible(true);
              });
            }
          }}
          onLoadedData={() => {
            setHasError(false);
            setErrorDetails('');
          }}
          onLoadedMetadata={(e) => {
            syncDuration(e.currentTarget);
            updateBuffered(e.currentTarget);
            applyPendingResume(e.currentTarget);
          }}
          onDurationChange={(e) => {
            syncDuration(e.currentTarget);
            updateBuffered(e.currentTarget);
          }}
          onProgress={(e) => updateBuffered(e.currentTarget)}
          onTimeUpdate={(e) => {
            setCurrentTime(e.currentTarget.currentTime);
            syncDuration(e.currentTarget);
            updateBuffered(e.currentTarget);
            persistProgress(e.currentTarget);
          }}
          onError={(e) => {
            setIsBuffering(false);
            const mediaErr = e.currentTarget.error;
            const codeMap: Record<number, string> = {
              1: 'MEDIA_ERR_ABORTED',
              2: 'MEDIA_ERR_NETWORK',
              3: 'MEDIA_ERR_DECODE',
              4: 'MEDIA_ERR_SRC_NOT_SUPPORTED',
            };
            const codeLabel = mediaErr ? codeMap[mediaErr.code] || `CODE_${mediaErr.code}` : 'UNKNOWN_MEDIA_ERROR';
            const detail = mediaErr?.message ? `${codeLabel}: ${mediaErr.message}` : codeLabel;
            setHasError(true);
            setErrorDetails(detail);
          }}
          className="relative z-0 w-full h-full object-contain pointer-events-none"
        />
      )}

      {/* Always-active transparent tap & double-tap capture layer above <video> */}
      <div
        onClick={handleSurfaceTap}
        className="absolute inset-0 z-10 cursor-pointer"
        aria-label="Kontoroolka muuqaalka"
      />

      {/* Centered Buffering Spinner (visible only while actively buffering during playback) */}
      {isReadyToPlay && !hasError && isBuffering && playing && (
        <div
          aria-label="Waa la soo dejinayaa..."
          className="pointer-events-none absolute inset-0 z-[25] flex items-center justify-center"
        >
          <div className="w-14 h-14 rounded-full bg-black/65 flex items-center justify-center">
            <Loader2 className="w-8 h-8 text-[#0091EA] animate-spin" />
          </div>
        </div>
      )}

      {/* Custom Synced Subtitle Overlay (works across .srt/.vtt, mobile, fullscreen, and 90° rotated landscape) */}
      {isReadyToPlay && !hasError && activeSubtitleText && (
        <div
          dir={activeSubtitleLang === 'ar' ? 'rtl' : 'ltr'}
          className={`pointer-events-none absolute inset-x-4 z-[15] flex justify-center transition-all duration-200 ${
            !locked && controlsVisible ? 'bottom-24' : 'bottom-3'
          }`}
        >
          <span className="inline-block max-w-[92%] text-center text-[15px] sm:text-[18px] md:text-[21px] font-bold leading-snug tracking-wide text-white [text-shadow:0_2px_4px_rgba(0,0,0,0.95),0_0_3px_rgba(0,0,0,1)] bg-black/55 px-3 py-1 rounded-md whitespace-pre-line">
            {activeSubtitleText}
          </span>
        </div>
      )}

      {/* Double-Tap Seek Feedback Indicator */}
      {seekIndicator && (
        <div
          className={`pointer-events-none absolute top-1/2 -translate-y-1/2 z-20 flex flex-col items-center justify-center gap-1 px-5 py-4 rounded-2xl bg-black/65 text-white ${
            seekIndicator.side === 'left' ? 'left-[10%]' : 'right-[10%]'
          }`}
        >
          {seekIndicator.side === 'left' ? (
            <RotateCcw className="w-7 h-7" />
          ) : (
            <RotateCw className="w-7 h-7" />
          )}
          <span className="text-xs font-bold tabular-nums">
            {seekIndicator.side === 'left' ? `-${seekIndicator.total}s` : `+${seekIndicator.total}s`}
          </span>
        </div>
      )}

      {(hasError || !cleanActiveUrl) && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute inset-0 z-30 flex items-center justify-center bg-black/85 p-4 sm:p-6 overflow-y-auto"
        >
          <div className="my-auto max-w-lg w-full bg-[#1F2A38] border border-white/10 rounded-xl p-4 sm:p-5 text-center space-y-3">
            <AlertCircle className="w-7 h-7 sm:w-8 sm:h-8 text-[#EF4444] mx-auto" />
            <p className="text-sm text-white font-medium">
              Muuqaalka lama daawan karin. Hubi URL-ka ama dooro server kale.
            </p>
            {errorDetails.includes('MEDIA_ERR_SRC_NOT_SUPPORTED') && (
              <p className="text-xs text-[#FCD34D] bg-[#F59E0B]/10 border border-[#F59E0B]/25 rounded-lg px-3 py-2 leading-relaxed">
                Taleefankaaga/browser-kan (gaar ahaan iPhone/Safari) ma taageero nooca uu u duuban yahay faylkan (tusaale H.265/HEVC). Dooro server kale ama adeegso H.264 MP4.
              </p>
            )}
            <div className="text-[11px] font-mono text-[#94A3B8] break-all leading-relaxed bg-[#141B24] rounded-lg px-3 py-2 border border-white/5 text-left space-y-1">
              <div>Nooca: {server.type || 'direct'}</div>
              <div>Link: {cleanActiveUrl || 'Faaruq/Empty'}</div>
              <div>
                Ciladda:{' '}
                {errorDetails || (!cleanActiveUrl ? 'Linkigu waa faaruq' : 'Lama yaqaan')}
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  if (!cleanActiveUrl) {
                    loadData();
                    return;
                  }
                  if (currentTime > 15) {
                    resumeTargetRef.current = currentTime;
                  }
                  setHasError(false);
                  setErrorDetails('');
                  setIsBuffering(false);
                  userPausedRef.current = false;
                  hasStartedPlaybackRef.current = false;
                  autoPlayBlockedRef.current = false;
                  setRetryCount((c) => c + 1);
                }}
                className="min-h-[42px] px-4 py-2 rounded-lg bg-[#0091EA] hover:bg-[#1E88E5] text-white text-sm font-semibold inline-flex items-center gap-1.5"
              >
                <RotateCcw className="w-4 h-4" />
                Dib u isku day
              </button>
              <button
                type="button"
                onClick={handleBack}
                className="min-h-[42px] px-4 py-2 rounded-lg bg-[#232F3E] hover:bg-[#2C3B4E] border border-white/10 text-white text-sm font-semibold"
              >
                Ku noqo server-yada
              </button>
              {cleanActiveUrl && (
                <a
                  href={cleanActiveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[42px] px-4 py-2 rounded-lg bg-[#232F3E] hover:bg-[#2C3B4E] border border-white/10 text-white text-sm font-semibold inline-flex items-center gap-1.5"
                >
                  <ExternalLink className="w-4 h-4" />
                  Ku fur daaqad cusub
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Next Episode End Prompt */}
      {endedPromptVisible && nextEpisode && onNavigate && !hasError && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute inset-0 z-30 flex items-center justify-center bg-black/75 p-4"
        >
          <div className="max-w-sm w-full bg-[#1F2A38] border border-white/15 rounded-2xl p-5 text-center space-y-4 shadow-2xl">
            <p className="text-xs font-semibold text-[#0091EA]">Xalqaddu way dhammaatay</p>
            <h3 className="text-base font-bold text-white">
              Xalqadda Xigta: {nextEpisode.episodeNumber}
              {nextEpisode.suffix ? ` · ${nextEpisode.suffix}` : ''}
            </h3>
            <div className="flex items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => setEndedPromptVisible(false)}
                className="min-h-[42px] px-4 rounded-lg bg-[#232F3E] border border-white/10 text-white text-sm font-medium"
              >
                Iska xir
              </button>
              <button
                type="button"
                onClick={handleGoNextEpisode}
                className="min-h-[42px] px-4 rounded-lg bg-[#0091EA] hover:bg-[#1E88E5] text-white text-sm font-bold inline-flex items-center gap-1.5"
              >
                <SkipForward className="w-4 h-4" />
                Xalqadda Xigta
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lock Screen Unlock Pill — appears briefly when locked screen is tapped */}
      {locked && lockHintVisible && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute top-5 left-5 z-40"
        >
          <button
            type="button"
            onClick={() => {
              if (lockTimerRef.current) window.clearTimeout(lockTimerRef.current);
              setLocked(false);
              setLockHintVisible(false);
              setControlsVisible(true);
            }}
            className="min-h-[44px] flex items-center gap-2 px-4 py-2.5 rounded-lg bg-black/80 border border-white/25 text-white text-sm font-semibold shadow-xl"
          >
            <Unlock className="w-4 h-4 text-[#0091EA]" />
            Fur Qufulka
          </button>
        </div>
      )}

      {/* Custom Player Overlay Controls — container stays pointer-events-none so empty space taps always hit z-10 */}
      <div
        aria-hidden={locked || !controlsVisible}
        className={`pointer-events-none absolute inset-0 z-20 flex flex-col justify-between bg-gradient-to-b from-black/75 via-black/15 to-black/85 ${
          isLandscapeLayout ? 'px-5 py-3' : 'px-3 py-2 sm:px-5 sm:py-4'
        } transition-opacity duration-200 ${
          !locked && controlsVisible ? 'opacity-100 visible' : 'opacity-0 invisible'
        }`}
      >
        {/* Top Bar */}
        <div
          onClick={(e) => e.stopPropagation()}
          className={`flex items-center justify-between gap-2 ${
            !locked && controlsVisible ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
        >
          <button
            type="button"
            onClick={handleBack}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-white hover:bg-white/10 shrink-0"
            aria-label="Dib u noqo"
          >
            <ArrowLeft className="w-6 h-6" />
          </button>

          <div className="text-center min-w-0 flex-1">
            <h1 className="text-xs sm:text-base font-bold text-white truncate">
              {anime.title}
            </h1>
            <p className="text-[11px] sm:text-xs text-white/80">
              Xalqadda : {episode.episodeNumber}
            </p>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {nextEpisode && onNavigate && (
              <button
                type="button"
                onClick={handleGoNextEpisode}
                className="min-h-[40px] px-2.5 flex items-center gap-1 rounded-lg bg-[#0091EA]/90 hover:bg-[#0091EA] text-white text-xs font-semibold"
                title={`Xalqadda ${nextEpisode.episodeNumber}`}
              >
                <SkipForward className="w-4 h-4" />
                <span className="hidden sm:inline">Xigta</span>
              </button>
            )}
            <button
              type="button"
              onClick={toggleFullscreen}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center gap-1.5 px-2 rounded-lg text-white hover:bg-white/10 shrink-0"
              aria-label="Shaashad buuxda / Jiif"
              title={isExpanded ? 'Ka bax shaashadda buuxda' : 'Shaashad buuxda'}
            >
              {isExpanded ? <Minimize className="w-5 h-5" /> : <Maximize className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Center Playback Controls (clean, uncluttered) */}
        <div className="relative flex items-center justify-center flex-1 min-h-0 pointer-events-none">
          <div
            onClick={(e) => e.stopPropagation()}
            className={`flex items-center ${isLandscapeLayout ? 'gap-12' : 'gap-8 sm:gap-12'} ${
              !locked && controlsVisible ? 'pointer-events-auto' : 'pointer-events-none'
            }`}
          >
            <button
              type="button"
              onClick={() => seekBy(-10)}
              className="min-w-[46px] min-h-[46px] flex flex-col items-center justify-center text-white hover:scale-110 transition-transform"
              aria-label="Dib u celi 10 ilbiriqsi"
            >
              <div className="relative flex items-center justify-center">
                <RotateCcw className="w-8 h-8 sm:w-9 sm:h-9" />
                <span className="absolute text-[9px] sm:text-[10px] font-bold mt-0.5 tabular-nums">10</span>
              </div>
            </button>

            <button
              type="button"
              onClick={togglePlay}
              className="w-14 h-14 sm:w-16 sm:h-16 flex items-center justify-center rounded-full text-white hover:bg-white/10 transition-colors"
              aria-label={playing ? 'Jooji' : 'Daar'}
            >
              {isBuffering && playing ? (
                <span className="w-10 h-10 sm:w-11 sm:h-11" aria-hidden="true" />
              ) : playing ? (
                <Pause className="w-10 h-10 sm:w-11 sm:h-11 fill-white" />
              ) : (
                <Play className="w-10 h-10 sm:w-11 sm:h-11 fill-white ml-1" />
              )}
            </button>

            <button
              type="button"
              onClick={() => seekBy(10)}
              className="min-w-[46px] min-h-[46px] flex flex-col items-center justify-center text-white hover:scale-110 transition-transform"
              aria-label="Horay u wad 10 ilbiriqsi"
            >
              <div className="relative flex items-center justify-center">
                <RotateCw className="w-8 h-8 sm:w-9 sm:h-9" />
                <span className="absolute text-[9px] sm:text-[10px] font-bold mt-0.5 tabular-nums">10</span>
              </div>
            </button>
          </div>
        </div>

        {/* Bottom Timeline & Action Bar */}
        <div
          onClick={(e) => e.stopPropagation()}
          className={`space-y-2 sm:space-y-3 ${
            !locked && controlsVisible ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
        >
          {/* Rotation-aware Pointer Timeline */}
          <div className="flex items-center gap-2.5 sm:gap-3">
            <span className="text-[11px] sm:text-xs font-mono tabular-nums text-white shrink-0">
              {formatTime(currentTime)}
            </span>
            <div
              role="slider"
              tabIndex={0}
              aria-label="Waqtiga muuqaalka"
              aria-valuemin={0}
              aria-valuemax={Math.round(duration || 0)}
              aria-valuenow={Math.round(currentTime)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight') {
                  e.preventDefault();
                  seekBy(5);
                } else if (e.key === 'ArrowLeft') {
                  e.preventDefault();
                  seekBy(-5);
                }
              }}
              onPointerDown={(e) => {
                e.stopPropagation();
                setDraggingSeek(true);
                e.currentTarget.setPointerCapture(e.pointerId);
                updateSeekFromPointer(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (!draggingSeek) return;
                e.stopPropagation();
                updateSeekFromPointer(e.clientX, e.clientY);
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                setDraggingSeek(false);
                try {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                } catch {
                  // ignore
                }
                scheduleHideControls();
              }}
              onPointerCancel={(e) => {
                e.stopPropagation();
                setDraggingSeek(false);
              }}
              className="flex-1 py-2.5 flex items-center cursor-pointer touch-none select-none"
            >
              <div
                ref={seekTrackRef}
                className="relative w-full h-1.5 rounded-full bg-white/25"
              >
                <div
                  style={{ width: `${bufferedPct}%` }}
                  className="absolute left-0 top-0 bottom-0 rounded-full bg-white/50 transition-[width] duration-150"
                />
                <div
                  style={{ width: `${progressPct}%` }}
                  className="absolute left-0 top-0 bottom-0 rounded-full bg-[#0091EA]"
                />
                <div
                  style={{ left: `calc(${progressPct}% - 7px)` }}
                  className="absolute top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-[#0091EA] ring-2 ring-white shadow-md"
                />
              </div>
            </div>
            <span className="text-[11px] sm:text-xs font-mono tabular-nums text-white shrink-0">
              {formatTime(duration)}
            </span>
          </div>

          {/* Bottom 5 Action Controls */}
          <div className="flex items-center justify-between gap-1 sm:gap-2 text-[11px] sm:text-sm text-white relative">
            {/* Speed */}
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => {
                  setSpeedMenuOpen((p) => !p);
                  setQualityMenuOpen(false);
                  setCaptionsMenuOpen(false);
                }}
                className="min-h-[40px] px-2 sm:px-2.5 flex items-center gap-1.5 rounded-lg hover:bg-white/10"
              >
                <Gauge className="w-4 h-4 shrink-0" />
                <span className="whitespace-nowrap">
                  <span className={isLandscapeLayout ? 'inline' : 'hidden sm:inline'}>Xawaaraha </span>
                  ({playbackRate}x)
                </span>
              </button>
              {speedMenuOpen && (
                <div className="absolute bottom-12 left-0 bg-[#1F2A38] border border-white/10 rounded-xl shadow-2xl py-1 w-32 z-30">
                  {[0.5, 1, 1.25, 1.5, 2].map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => {
                        setPlaybackRate(spd);
                        setSpeedMenuOpen(false);
                      }}
                      className={`w-full px-3 py-2 text-left text-xs font-medium ${
                        playbackRate === spd ? 'text-[#0091EA] font-bold' : 'text-white'
                      } hover:bg-white/5`}
                    >
                      {spd}x
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Lock */}
            <button
              type="button"
              onClick={() => {
                setLocked(true);
                setControlsVisible(false);
                setSpeedMenuOpen(false);
                setQualityMenuOpen(false);
                setCaptionsMenuOpen(false);
                showLockHintBriefly();
              }}
              className="min-h-[40px] px-2 sm:px-2.5 flex items-center gap-1.5 rounded-lg hover:bg-white/10 shrink-0"
            >
              <Lock className="w-4 h-4 shrink-0" />
              <span>Quful</span>
            </button>

            {/* Captions / Tarjumada */}
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => {
                  setCaptionsMenuOpen((p) => !p);
                  setSpeedMenuOpen(false);
                  setQualityMenuOpen(false);
                }}
                className={`min-h-[40px] px-2 sm:px-2.5 flex items-center gap-1.5 rounded-lg hover:bg-white/10 ${
                  activeSubtitleLang !== 'off' && availableSubtitles.length > 0
                    ? 'text-[#0091EA]'
                    : 'text-white'
                }`}
              >
                <Captions className="w-4 h-4 shrink-0" />
                <span className="whitespace-nowrap">Captions</span>
              </button>
              {captionsMenuOpen && (
                <div className="absolute bottom-12 left-1/2 -translate-x-1/2 bg-[#1F2A38] border border-white/10 rounded-xl shadow-2xl py-1 w-44 z-30">
                  <button
                    type="button"
                    onClick={() => selectSubtitleLang('off')}
                    className={`w-full px-3 py-2 text-left text-xs font-medium ${
                      activeSubtitleLang === 'off' ? 'text-[#0091EA] font-bold' : 'text-white'
                    } hover:bg-white/5`}
                  >
                    Dami (Off)
                  </button>
                  {availableSubtitles.length === 0 ? (
                    <div className="px-3 py-2 text-[11px] text-[#94A3B8]">
                      Tarjumad looma hayo
                    </div>
                  ) : (
                    availableSubtitles.map((lang) => (
                      <button
                        key={lang.code}
                        type="button"
                        onClick={() => selectSubtitleLang(lang.code)}
                        className={`w-full px-3 py-2 text-left text-xs font-medium ${
                          activeSubtitleLang === lang.code
                            ? 'text-[#0091EA] font-bold'
                            : 'text-white'
                        } hover:bg-white/5`}
                      >
                        {lang.label}
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Quality */}
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => {
                  setQualityMenuOpen((p) => !p);
                  setSpeedMenuOpen(false);
                  setCaptionsMenuOpen(false);
                }}
                className="min-h-[40px] px-2 sm:px-2.5 flex items-center gap-1.5 rounded-lg hover:bg-white/10"
              >
                <Settings className="w-4 h-4 shrink-0" />
                <span className="whitespace-nowrap">
                  <span className={isLandscapeLayout ? 'inline' : 'hidden sm:inline'}>Tayada </span>
                  ({activeQualityLabel})
                </span>
              </button>
              {qualityMenuOpen && (
                <div className="absolute bottom-12 left-1/2 -translate-x-1/2 bg-[#1F2A38] border border-white/10 rounded-xl shadow-2xl py-1 w-36 z-30">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveUrl(resolveServerUrl(server));
                      setActiveQualityLabel('Caadi');
                      setQualityMenuOpen(false);
                    }}
                    className={`w-full px-3 py-2 text-left text-xs font-medium ${
                      cleanActiveUrl === resolveServerUrl(server) ? 'text-[#0091EA] font-bold' : 'text-white'
                    } hover:bg-white/5`}
                  >
                    Caadi (Asal)
                  </button>
                  {(server.qualities || []).map((q) => {
                    const cleanQ = extractCleanVideoUrl(q.url);
                    return (
                      <button
                        key={q.label}
                        type="button"
                        onClick={() => {
                          const resumeAt = videoRef.current?.currentTime || 0;
                          setActiveUrl(cleanQ);
                          setActiveQualityLabel(q.label);
                          setQualityMenuOpen(false);
                          setTimeout(() => {
                            if (videoRef.current) videoRef.current.currentTime = resumeAt;
                          }, 250);
                        }}
                        className={`w-full px-3 py-2 text-left text-xs font-medium ${
                          cleanActiveUrl === cleanQ ? 'text-[#0091EA] font-bold' : 'text-white'
                        } hover:bg-white/5`}
                      >
                        {q.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Download */}
            <button
              type="button"
              onClick={handleDownload}
              className="min-h-[40px] px-2 sm:px-2.5 flex items-center gap-1.5 rounded-lg hover:bg-white/10 shrink-0"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span className={isLandscapeLayout ? 'inline' : 'hidden sm:inline'}>Soo Dejiso</span>
            </button>

              {/* +85s Skip OP */}
              <button
                type="button"
                onClick={() => seekBy(85)}
                className="min-h-[40px] px-2 sm:px-2.5 flex items-center font-mono font-semibold rounded-lg hover:bg-white/10 tabular-nums shrink-0"
              >
                +85 s
              </button>
            </div>
          </div>
      </div>
    </div>
  );
};
