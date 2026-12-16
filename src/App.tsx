import React, { useCallback, useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ToastProvider, useToast } from './contexts/ToastContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SidebarDrawer } from './components/SidebarDrawer';
import { HomePage } from './pages/HomePage';
import { SearchPage } from './pages/SearchPage';
import { AnimeDetailsPage } from './pages/AnimeDetailsPage';
import { EpisodeServerPage } from './pages/EpisodeServerPage';
import { VideoPlayerPage } from './pages/VideoPlayerPage';
import { WatchlistPage } from './pages/WatchlistPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AuthPage } from './pages/AuthPage';
import { CommentsPage } from './pages/CommentsPage';
import { AdminAnimeFormPage } from './pages/AdminAnimeFormPage';
import { AdminMovieUploadPage } from './pages/AdminMovieUploadPage';
import { AdminAnimeEpisodesPage } from './pages/AdminAnimeEpisodesPage';
import { fetchAnimes } from './lib/firestoreService';
import { Anime, AppView } from './types/anime';

function parsePathToView(pathname: string): AppView {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/') return { name: 'home' };
  if (clean === '/search') return { name: 'search' };
  if (clean === '/watchlist') return { name: 'watchlist' };
  if (clean === '/login') return { name: 'login' };
  if (clean === '/signup') return { name: 'signup' };
  if (clean === '/admin') return { name: 'admin' };
  if (clean === '/admin/anime/new') return { name: 'adminNewAnime' };
  if (clean === '/admin/movie/new') return { name: 'adminNewMovie' };

  const adminEditMatch = clean.match(/^\/admin\/anime\/([^/]+)\/edit$/);
  if (adminEditMatch) {
    return { name: 'adminEditAnime', animeId: decodeURIComponent(adminEditMatch[1]) };
  }

  const adminEpMatch = clean.match(/^\/admin\/anime\/([^/]+)\/episodes$/);
  if (adminEpMatch) {
    return { name: 'adminAnimeEpisodes', animeId: decodeURIComponent(adminEpMatch[1]) };
  }

  const playerMatch = clean.match(/^\/anime\/([^/]+)\/episode\/([^/]+)\/watch\/([^/]+)$/);
  if (playerMatch) {
    return {
      name: 'player',
      animeId: decodeURIComponent(playerMatch[1]),
      episodeId: decodeURIComponent(playerMatch[2]),
      serverId: decodeURIComponent(playerMatch[3]),
    };
  }

  const epCommentsMatch = clean.match(/^\/anime\/([^/]+)\/episode\/([^/]+)\/comments$/);
  if (epCommentsMatch) {
    return {
      name: 'comments',
      animeId: decodeURIComponent(epCommentsMatch[1]),
      episodeId: decodeURIComponent(epCommentsMatch[2]),
    };
  }

  const epMatch = clean.match(/^\/anime\/([^/]+)\/episode\/([^/]+)$/);
  if (epMatch) {
    return {
      name: 'episode',
      animeId: decodeURIComponent(epMatch[1]),
      episodeId: decodeURIComponent(epMatch[2]),
    };
  }

  const animeCommentsMatch = clean.match(/^\/anime\/([^/]+)\/comments$/);
  if (animeCommentsMatch) {
    return {
      name: 'comments',
      animeId: decodeURIComponent(animeCommentsMatch[1]),
    };
  }

  const animeMatch = clean.match(/^\/anime\/([^/]+)$/);
  if (animeMatch) {
    return { name: 'anime', animeId: decodeURIComponent(animeMatch[1]) };
  }

  return { name: 'home' };
}

function viewToPath(view: AppView): string {
  switch (view.name) {
    case 'home':
      return '/';
    case 'search':
      return '/search';
    case 'watchlist':
      return '/watchlist';
    case 'login':
      return '/login';
    case 'signup':
      return '/signup';
    case 'anime':
      return `/anime/${encodeURIComponent(view.animeId)}`;
    case 'comments':
      return view.episodeId
        ? `/anime/${encodeURIComponent(view.animeId)}/episode/${encodeURIComponent(view.episodeId)}/comments`
        : `/anime/${encodeURIComponent(view.animeId)}/comments`;
    case 'episode':
      return `/anime/${encodeURIComponent(view.animeId)}/episode/${encodeURIComponent(view.episodeId)}`;
    case 'player':
      return `/anime/${encodeURIComponent(view.animeId)}/episode/${encodeURIComponent(view.episodeId)}/watch/${encodeURIComponent(view.serverId)}`;
    case 'admin':
      return '/admin';
    case 'adminNewAnime':
      return '/admin/anime/new';
    case 'adminNewMovie':
      return '/admin/movie/new';
    case 'adminEditAnime':
      return `/admin/anime/${encodeURIComponent(view.animeId)}/edit`;
    case 'adminAnimeEpisodes':
      return `/admin/anime/${encodeURIComponent(view.animeId)}/episodes`;
    default:
      return '/';
  }
}

function buildInitialStack(): AppView[] {
  const initial = parsePathToView(window.location.pathname);
  return initial.name === 'home' ? [initial] : [{ name: 'home' }, initial];
}

const SomAnimeShell: React.FC = () => {
  const { authReady } = useAuth();
  const { showToast } = useToast();

  const [history, setHistory] = useState<AppView[]>(buildInitialStack);
  const [animes, setAnimes] = useState<Anime[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const currentView = history[history.length - 1] || { name: 'home' };

  const loadCatalog = useCallback(
    async (forceRefresh = false) => {
      setLoadingCatalog(true);
      try {
        const data = await fetchAnimes(forceRefresh);
        setAnimes(data);
      } catch {
        showToast('Khalad ayaa dhacay soo dejinta liiska anime-yada.', 'error');
      } finally {
        setLoadingCatalog(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    loadCatalog(false);
  }, [loadCatalog]);

  useEffect(() => {
    const onPopState = () => {
      const parsed = parsePathToView(window.location.pathname);
      window.scrollTo({ top: 0 });
      setHistory(parsed.name === 'home' ? [parsed] : [{ name: 'home' }, parsed]);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const syncUrl = (view: AppView, replace = false) => {
    try {
      const nextPath = viewToPath(view);
      if (window.location.pathname !== nextPath) {
        if (replace) {
          window.history.replaceState(view, '', nextPath);
        } else {
          window.history.pushState(view, '', nextPath);
        }
      }
    } catch {
      // ignore history errors inside restricted frames
    }
  };

  const navigate = useCallback((view: AppView) => {
    window.scrollTo({ top: 0 });
    setHistory((prev) => {
      const top = prev[prev.length - 1];
      const replaceTop =
        (top?.name === 'episode' && view.name === 'episode' && top.animeId === view.animeId) ||
        ((top?.name === 'login' || top?.name === 'signup') &&
          (view.name === 'login' || view.name === 'signup'));

      syncUrl(view, replaceTop);

      if (replaceTop) {
        return [...prev.slice(0, -1), view];
      }
      if (view.name === 'home') {
        return [{ name: 'home' }];
      }
      return [...prev, view];
    });
  }, []);

  const goBack = useCallback(() => {
    window.scrollTo({ top: 0 });
    setHistory((prev) => {
      const nextStack = prev.length > 1 ? prev.slice(0, -1) : [{ name: 'home' } as AppView];
      const target = nextStack[nextStack.length - 1] || { name: 'home' };
      syncUrl(target, true);
      return nextStack;
    });
  }, []);

  const requiresAuthWait =
    currentView.name === 'watchlist' ||
    currentView.name === 'admin' ||
    currentView.name === 'adminNewAnime' ||
    currentView.name === 'adminNewMovie' ||
    currentView.name === 'adminEditAnime' ||
    currentView.name === 'adminAnimeEpisodes';

  if (!authReady && requiresAuthWait) {
    return (
      <div className="min-h-screen bg-[#141B24] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#0091EA] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#141B24] text-white">
      {currentView.name === 'home' && (
        <HomePage
          animes={animes}
          loading={loadingCatalog}
          onOpenMenu={() => setDrawerOpen(true)}
          onNavigate={navigate}
          onOpenAuth={() => navigate({ name: 'login' })}
        />
      )}

      {currentView.name === 'search' && (
        <SearchPage
          animes={animes}
          initialGenre={currentView.initialGenre}
          onBack={goBack}
          onNavigate={navigate}
        />
      )}

      {currentView.name === 'watchlist' && (
        <WatchlistPage
          onBack={goBack}
          onNavigate={navigate}
          onOpenAuth={() => navigate({ name: 'login' })}
        />
      )}

      {(currentView.name === 'login' || currentView.name === 'signup') && (
        <AuthPage
          initialMode={currentView.name}
          onBack={goBack}
          onNavigate={navigate}
        />
      )}

      {currentView.name === 'anime' && (
        <AnimeDetailsPage
          animeId={currentView.animeId}
          initialTab={currentView.tab}
          onBack={goBack}
          onNavigate={navigate}
          onRequireAuth={() => navigate({ name: 'login' })}
          onAnimeUpdated={() => loadCatalog(true)}
        />
      )}

      {currentView.name === 'comments' && (
        <CommentsPage
          animeId={currentView.animeId}
          episodeId={currentView.episodeId}
          episodeNumber={currentView.episodeNumber}
          onBack={goBack}
          onRequireAuth={() => navigate({ name: 'login' })}
        />
      )}

      {currentView.name === 'episode' && (
        <EpisodeServerPage
          animeId={currentView.animeId}
          episodeId={currentView.episodeId}
          onBack={goBack}
          onNavigate={navigate}
          onRequireAuth={() => navigate({ name: 'login' })}
        />
      )}

      {currentView.name === 'player' && (
        <VideoPlayerPage
          animeId={currentView.animeId}
          episodeId={currentView.episodeId}
          serverId={currentView.serverId}
          onBack={goBack}
          onNavigate={navigate}
        />
      )}

      {currentView.name === 'admin' && (
        <AdminDashboardPage
          animes={animes}
          onBack={goBack}
          onNavigate={navigate}
          onRefreshCatalog={() => loadCatalog(true)}
        />
      )}

      {currentView.name === 'adminNewMovie' && (
        <AdminMovieUploadPage
          onBack={goBack}
          onRefreshCatalog={() => loadCatalog(true)}
        />
      )}

      {(currentView.name === 'adminNewAnime' || currentView.name === 'adminEditAnime') && (
        <AdminAnimeFormPage
          animeId={currentView.name === 'adminEditAnime' ? currentView.animeId : undefined}
          onBack={goBack}
          onNavigate={navigate}
          onRefreshCatalog={() => loadCatalog(true)}
        />
      )}

      {currentView.name === 'adminAnimeEpisodes' && (
        <AdminAnimeEpisodesPage
          animeId={currentView.animeId}
          onBack={goBack}
          onRefreshCatalog={() => loadCatalog(true)}
        />
      )}

      <SidebarDrawer
        open={drawerOpen}
        currentView={currentView}
        onClose={() => setDrawerOpen(false)}
        onNavigate={navigate}
        onOpenAuth={() => navigate({ name: 'login' })}
      />
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <SomAnimeShell />
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
