import React from 'react';
import {
  Home,
  Search,
  Bookmark,
  Shield,
  LogIn,
  LogOut,
  X,
  User as UserIcon,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { AppView } from '../types/anime';

interface SidebarDrawerProps {
  open: boolean;
  currentView: AppView;
  onClose: () => void;
  onNavigate: (view: AppView) => void;
  onOpenAuth: () => void;
}

export const SidebarDrawer: React.FC<SidebarDrawerProps> = ({
  open,
  currentView,
  onClose,
  onNavigate,
  onOpenAuth,
}) => {
  const { user, profile, isAdmin, isVerified, isMasterEmailUnverified, logout } = useAuth();

  if (!open) return null;

  const go = (view: AppView) => {
    onNavigate(view);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex">
      <div
        className="fixed inset-0 bg-black/75"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="relative z-10 w-72 max-w-[85vw] h-full bg-[#18212D] border-r border-white/10 flex flex-col shadow-2xl">
        {/* User Profile Header */}
        <div className="p-5 bg-[#1F2A38] border-b border-white/10">
          <div className="flex items-center justify-between mb-4">
            <span className="font-display text-base sm:text-lg font-bold tracking-tight text-white">
              KP MOVIES AND SERIES
            </span>
            <button
              type="button"
              onClick={onClose}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center text-[#94A3B8] hover:text-white rounded-lg"
              aria-label="Xir liiska"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {user ? (
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-[#0091EA]/20 border border-[#0091EA]/40 flex items-center justify-center text-[#0091EA] shrink-0">
                  <UserIcon className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-white truncate">
                    {profile?.displayName || user.displayName || 'Isticmaale'}
                  </p>
                  <p className="text-xs text-[#94A3B8] truncate">{user.email}</p>
                </div>
              </div>

              {!isVerified && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAuth();
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg bg-[#F59E0B]/15 border border-[#F59E0B]/30 text-xs text-[#FCD34D] text-left"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>
                    {isMasterEmailUnverified
                      ? 'Xaqiiji iimaylkaaga si aad u furto Maamulka.'
                      : 'Iimaylkaaga wali lama xaqiijin — Guji halkan.'}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={async () => {
                  await logout();
                  onClose();
                }}
                className="w-full min-h-[42px] flex items-center justify-center gap-2 rounded-lg bg-[#232F3E] hover:bg-[#EF4444]/20 hover:text-[#FCA5A5] text-sm font-medium text-[#94A3B8] border border-white/10 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                Ka Bax
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-[#94A3B8] leading-relaxed">
                Soo gal si aad u keydiso liiskaaga, u qiimeyso xalqadaha, ugana qayb qaadato faallooyinka.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => go({ name: 'login' })}
                  className="min-h-[44px] flex items-center justify-center gap-1.5 rounded-lg bg-[#0091EA] hover:bg-[#1E88E5] text-white text-xs sm:text-sm font-semibold transition-colors"
                >
                  <LogIn className="w-4 h-4" />
                  Soo Gal
                </button>
                <button
                  type="button"
                  onClick={() => go({ name: 'signup' })}
                  className="min-h-[44px] flex items-center justify-center rounded-lg bg-[#232F3E] hover:bg-[#2C3B4E] border border-white/10 text-white text-xs sm:text-sm font-semibold transition-colors"
                >
                  Is Diiwaangeli
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          <button
            type="button"
            onClick={() => go({ name: 'home' })}
            className={`w-full min-h-[46px] flex items-center gap-3 px-3.5 rounded-lg text-sm font-medium transition-colors ${
              currentView.name === 'home'
                ? 'bg-[#0091EA]/15 text-[#0091EA]'
                : 'text-white/90 hover:bg-[#1F2A38]'
            }`}
          >
            <Home className="w-5 h-5 shrink-0" />
            <span className="truncate">Bogga Hore / Cusboonaysiinta</span>
          </button>

          <button
            type="button"
            onClick={() => go({ name: 'search' })}
            className={`w-full min-h-[46px] flex items-center gap-3 px-3.5 rounded-lg text-sm font-medium transition-colors ${
              currentView.name === 'search'
                ? 'bg-[#0091EA]/15 text-[#0091EA]'
                : 'text-white/90 hover:bg-[#1F2A38]'
            }`}
          >
            <Search className="w-5 h-5 shrink-0" />
            <span>Raadi</span>
          </button>

          {user && (
            <button
              type="button"
              onClick={() => go({ name: 'watchlist' })}
              className={`w-full min-h-[46px] flex items-center gap-3 px-3.5 rounded-lg text-sm font-medium transition-colors ${
                currentView.name === 'watchlist'
                  ? 'bg-[#0091EA]/15 text-[#0091EA]'
                  : 'text-white/90 hover:bg-[#1F2A38]'
              }`}
            >
              <Bookmark className="w-5 h-5 shrink-0" />
              <span>Liiskayga</span>
            </button>
          )}

          {isAdmin && (
            <div className="pt-3 mt-3 border-t border-white/10">
              <button
                type="button"
                onClick={() => go({ name: 'admin' })}
                className={`w-full min-h-[46px] flex items-center gap-3 px-3.5 rounded-lg text-sm font-semibold transition-colors ${
                  currentView.name === 'admin' ||
                  currentView.name === 'adminNewAnime' ||
                  currentView.name === 'adminEditAnime' ||
                  currentView.name === 'adminAnimeEpisodes'
                    ? 'bg-[#0091EA] text-white'
                    : 'text-[#0091EA] hover:bg-[#0091EA]/15'
                }`}
              >
                <Shield className="w-5 h-5 shrink-0" />
                <span>Maamulka (Dashboard)</span>
              </button>
            </div>
          )}
        </nav>

        <div className="p-4 border-t border-white/10 text-xs text-[#94A3B8]">
          KP MOVIES AND SERIES · Af-Maxaa-tiri
        </div>
      </aside>
    </div>
  );
};
