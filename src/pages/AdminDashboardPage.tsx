import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Clapperboard,
  Film,
  Layers,
  MessageSquare,
  Pencil,
  Plus,
  Shield,
  Trash2,
  Users,
} from 'lucide-react';
import { SafePosterImage } from '../components/SafePosterImage';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import {
  deleteAnime,
  deleteComment,
  fetchAdminOverview,
  fetchAllCommentsAdmin,
  fetchAllUsersAdmin,
} from '../lib/firestoreService';
import { Anime, AppView, CommentItem, UserProfile } from '../types/anime';

interface AdminDashboardPageProps {
  animes: Anime[];
  onBack: () => void;
  onNavigate: (view: AppView) => void;
  onRefreshCatalog: () => Promise<void>;
}

type AdminTab = 'overview' | 'animes' | 'moderation';

export const AdminDashboardPage: React.FC<AdminDashboardPageProps> = ({
  animes,
  onBack,
  onNavigate,
  onRefreshCatalog,
}) => {
  const { isAdmin } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<AdminTab>('animes');
  const [catalogFilter, setCatalogFilter] = useState<'all' | 'Filim' | 'series'>('all');

  const [stats, setStats] = useState({
    totalAnimes: 0,
    totalEpisodes: 0,
    totalUsers: 0,
    totalComments: 0,
  });

  const [confirmDeleteAnime, setConfirmDeleteAnime] = useState<Anime | null>(null);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loadingMod, setLoadingMod] = useState(false);

  const loadOverview = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const ov = await fetchAdminOverview();
      setStats(ov);
    } catch {
      // handled on explicit actions
    }
  }, [isAdmin]);

  useEffect(() => {
    if (tab === 'overview') {
      loadOverview();
    }
  }, [tab, loadOverview, animes.length]);

  const loadModeration = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingMod(true);
    try {
      const [cList, uList] = await Promise.all([
        fetchAllCommentsAdmin(),
        fetchAllUsersAdmin(),
      ]);
      setComments(cList);
      setUsers(uList);
    } catch {
      showToast('Khalad ayaa dhacay soo dejinta faallooyinka iyo isticmaalayaasha.', 'error');
    } finally {
      setLoadingMod(false);
    }
  }, [isAdmin, showToast]);

  useEffect(() => {
    if (tab === 'moderation') {
      loadModeration();
    }
  }, [tab, loadModeration]);

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[#141B24] flex flex-col items-center justify-center p-6 text-center space-y-4">
        <Shield className="w-12 h-12 text-[#EF4444]" />
        <h2 className="text-lg font-bold text-white">Ogolaansho la&apos;aan</h2>
        <p className="text-sm text-[#94A3B8] max-w-sm">
          Boggan waxaa geli kara oo keliya Maamulaha Sare ee la xaqiijiyay.
        </p>
        <button
          type="button"
          onClick={onBack}
          className="px-5 py-2.5 rounded-lg bg-[#0091EA] text-white text-sm font-semibold"
        >
          Ku noqo bogga hore
        </button>
      </div>
    );
  }

  const handleDeleteAnime = async () => {
    if (!confirmDeleteAnime) return;
    try {
      await deleteAnime(confirmDeleteAnime.id);
      setConfirmDeleteAnime(null);
      await onRefreshCatalog();
      showToast('Anime-ga waa la tirtiray!', 'success');
    } catch {
      showToast('Khalad ayaa dhacay tirtirista anime-ga.', 'error');
    }
  };

  const handleDeleteCommentAdmin = async (commentId: string) => {
    try {
      await deleteComment(commentId);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      showToast('Faallada waa la tirtiray!', 'success');
    } catch {
      showToast('Khalad ayaa dhacay tirtirista faallada.', 'error');
    }
  };

  const navTabs: { id: AdminTab; label: string }[] = [
    { id: 'animes', label: 'Maaree Anime-yada & Xalqadaha' },
    { id: 'overview', label: 'Guudmar' },
    { id: 'moderation', label: 'Faallooyinka & Isticmaalayaasha' },
  ];

  return (
    <div className="min-h-screen bg-[#141B24] flex flex-col">
      {/* Sticky Top Bar */}
      <header className="sticky top-0 z-30 bg-[#1F2A38] border-b border-white/10">
        <div className="h-14 px-2 sm:px-4 flex items-center justify-between gap-2">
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
              Maamulka (Dashboard)
            </h1>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate({ name: 'adminNewMovie' })}
              className="min-h-[40px] px-3 rounded-lg bg-[#232F3E] hover:bg-[#2C3B4E] border border-[#0091EA]/40 text-[#0091EA] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5"
            >
              <Clapperboard className="w-4 h-4" />
              <span className="hidden sm:inline">Filim Dheer (3.5GB+)</span>
              <span className="sm:hidden">+ Filim</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ name: 'adminNewAnime' })}
              className="min-h-[40px] px-3 rounded-lg bg-[#0091EA] hover:bg-[#1E88E5] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Ku dar Taxane / Anime</span>
              <span className="sm:hidden">+ Taxane</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto px-3 pb-2.5">
          {navTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`min-h-[38px] px-3.5 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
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

      <main className="flex-1 w-full max-w-6xl mx-auto p-4 sm:p-6">
        {/* MANAGE ANIMES & STREAMLINED EPISODE WORKFLOW */}
        {tab === 'animes' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-white mr-2">
                  Maktabadda ({animes.length})
                </h2>
                {(
                  [
                    { id: 'all', label: 'Dhammaan' },
                    { id: 'Filim', label: 'Filimada Dhaadheer' },
                    { id: 'series', label: 'Taxanaha / Anime' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setCatalogFilter(f.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      catalogFilter === f.id
                        ? 'bg-[#0091EA] text-white'
                        : 'bg-[#1F2A38] text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'adminNewMovie' })}
                  className="min-h-[42px] inline-flex items-center gap-2 px-3.5 rounded-lg bg-[#232F3E] hover:bg-[#2C3B4E] border border-[#0091EA]/40 text-white text-xs sm:text-sm font-semibold"
                >
                  <Clapperboard className="w-4 h-4 text-[#0091EA]" />
                  + Filim Dheer (3.5GB+)
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'adminNewAnime' })}
                  className="min-h-[42px] inline-flex items-center gap-2 px-3.5 rounded-lg bg-[#0091EA] hover:bg-[#1E88E5] text-white text-xs sm:text-sm font-semibold"
                >
                  <Plus className="w-4 h-4" />
                  + Taxane / Anime
                </button>
              </div>
            </div>

            {animes.length === 0 ? (
              <div className="bg-[#1F2A38] border border-white/10 rounded-xl p-10 text-center space-y-3">
                <Film className="w-10 h-10 text-[#94A3B8]/60 mx-auto" />
                <p className="text-base font-bold text-white">Wali waxba laguma darin</p>
                <p className="text-sm text-[#94A3B8]">
                  Guji &quot;+ Filim Dheer (3.5GB+)&quot; ama &quot;+ Taxane / Anime&quot; si aad u bilowdo.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {animes
                  .filter((a) => {
                    if (catalogFilter === 'Filim') return a.type === 'Filim';
                    if (catalogFilter === 'series') return a.type !== 'Filim';
                    return true;
                  })
                  .map((a) => (
                  <div
                    key={a.id}
                    className="p-3.5 sm:p-4 rounded-xl bg-[#1F2A38] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-14 aspect-[2/3] rounded-md bg-[#141B24] overflow-hidden shrink-0">
                        <SafePosterImage
                          src={a.posterUrl}
                          alt={a.title}
                          iconClassName="w-5 h-5 opacity-70"
                        />
                      </div>
                      <div className="min-w-0 space-y-0.5">
                        <h3 className="text-sm sm:text-base font-bold text-white truncate">
                          {a.title}
                        </h3>
                        <p className="text-xs text-[#94A3B8]">
                          {a.status} · {a.type} · {a.year}
                        </p>
                        <p className="text-xs text-[#0091EA] font-medium">
                          Xalqaddii u dambeysay: {a.latestEpisodeNumber || 0}
                        </p>
                      </div>
                    </div>

                    {/* 3 Clear Action Buttons */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate({ name: 'adminAnimeEpisodes', animeId: a.id })
                        }
                        className="min-h-[42px] px-3.5 rounded-lg bg-[#0091EA] hover:bg-[#1E88E5] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5"
                      >
                        <Plus className="w-4 h-4" />
                        Ku dar Xalqad
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate({ name: 'adminEditAnime', animeId: a.id })
                        }
                        className="min-h-[42px] px-3.5 rounded-lg bg-[#232F3E] hover:bg-[#2C3B4E] border border-white/10 text-white text-xs sm:text-sm font-medium inline-flex items-center gap-1.5"
                      >
                        <Pencil className="w-4 h-4 text-[#94A3B8]" />
                        Wax ka beddel
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteAnime(a)}
                        className="min-h-[42px] px-3.5 rounded-lg bg-[#EF4444]/10 hover:bg-[#EF4444]/20 border border-[#EF4444]/30 text-[#FCA5A5] text-xs sm:text-sm font-medium inline-flex items-center gap-1.5"
                      >
                        <Trash2 className="w-4 h-4" />
                        Tirtir
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* OVERVIEW */}
        {tab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              {[
                { label: 'Wadarta Anime-yada', value: stats.totalAnimes, icon: Film },
                { label: 'Wadarta Xalqadaha', value: stats.totalEpisodes, icon: Layers },
                { label: 'Isticmaalayaasha', value: stats.totalUsers, icon: Users },
                { label: 'Faallooyinka', value: stats.totalComments, icon: MessageSquare },
              ].map((kpi) => {
                const Icon = kpi.icon;
                return (
                  <div
                    key={kpi.label}
                    className="bg-[#1F2A38] border border-white/10 rounded-xl p-4 sm:p-5 space-y-2"
                  >
                    <div className="flex items-center justify-between text-[#94A3B8]">
                      <span className="text-xs font-medium">{kpi.label}</span>
                      <Icon className="w-4 h-4 text-[#0091EA]" />
                    </div>
                    <div className="text-2xl sm:text-3xl font-bold text-white tabular-nums">
                      {kpi.value}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* MODERATION */}
        {tab === 'moderation' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-[#1F2A38] border border-white/10 rounded-xl p-4 space-y-3">
              <h2 className="text-base font-bold text-white">
                Faallooyinka ({comments.length})
              </h2>
              {loadingMod ? (
                <p className="text-sm text-[#94A3B8]">Soo dejinayaa...</p>
              ) : comments.length === 0 ? (
                <p className="text-sm text-[#94A3B8]">Wax faallo ah ma jiraan.</p>
              ) : (
                <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
                  {comments.map((c) => (
                    <div
                      key={c.id}
                      className="p-3 rounded-lg bg-[#141B24] border border-white/5 flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="text-xs font-semibold text-white">
                          {c.authorName}{' '}
                          <span className="text-[#94A3B8] font-normal">
                            {c.episodeNumber > 0 ? `· Xalqadda ${c.episodeNumber}` : '· Guud'}
                          </span>
                        </div>
                        <p className="text-xs text-white/90 break-words">{c.text}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteCommentAdmin(c.id)}
                        className="min-w-[36px] min-h-[36px] flex items-center justify-center text-[#94A3B8] hover:text-[#EF4444] shrink-0"
                        aria-label="Tirtir faallada"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="bg-[#1F2A38] border border-white/10 rounded-xl p-4 space-y-3">
              <h2 className="text-base font-bold text-white">
                Isticmaalayaasha Diiwaangashan ({users.length})
              </h2>
              {loadingMod ? (
                <p className="text-sm text-[#94A3B8]">Soo dejinayaa...</p>
              ) : users.length === 0 ? (
                <p className="text-sm text-[#94A3B8]">Wali isticmaalayaal lama hayo.</p>
              ) : (
                <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
                  {users.map((u) => (
                    <div
                      key={u.uid}
                      className="p-3 rounded-lg bg-[#141B24] border border-white/5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-white truncate">
                          {u.displayName}
                        </div>
                        <div className="text-xs text-[#94A3B8] truncate">{u.email}</div>
                      </div>
                      <span
                        className={`text-xs font-semibold px-2 py-0.5 rounded ${
                          u.role === 'admin'
                            ? 'bg-[#0091EA]/20 text-[#0091EA]'
                            : 'bg-white/5 text-[#94A3B8]'
                        }`}
                      >
                        {u.role === 'admin' ? 'Maamul' : 'Isticmaale'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      {/* Confirm Delete Anime */}
      {confirmDeleteAnime && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="max-w-sm w-full bg-[#1F2A38] border border-white/10 rounded-xl p-5 space-y-4">
            <h3 className="text-base font-bold text-white">Tirtir Anime-ga?</h3>
            <p className="text-sm text-[#94A3B8]">
              Ma hubtaa inaad tirtirto{' '}
              <strong className="text-white">{confirmDeleteAnime.title}</strong> iyo dhammaan xalqadihiisa?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteAnime(null)}
                className="min-h-[40px] px-4 rounded-lg bg-[#232F3E] text-white text-sm"
              >
                Ka noqo
              </button>
              <button
                type="button"
                onClick={handleDeleteAnime}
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
