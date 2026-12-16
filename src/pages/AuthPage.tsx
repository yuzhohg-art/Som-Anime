import React, { useState } from 'react';
import {
  ArrowLeft,
  Lock,
  LogIn,
  Mail,
  RefreshCw,
  ShieldCheck,
  User,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { AppView } from '../types/anime';

interface AuthPageProps {
  initialMode: 'login' | 'signup';
  onBack: () => void;
  onNavigate: (view: AppView) => void;
}

function mapAuthErrorToSomali(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Iimaylka ama erayga sirta ah waa khalad.';
    case 'auth/email-already-in-use':
      return 'Iimaylkan horey ayaa loo diiwaangeliyay. Fadlan soo gal.';
    case 'auth/weak-password':
      return 'Erayga sirta ah waa inuu ka koobnaadaa ugu yaraan 6 xaraf.';
    case 'auth/invalid-email':
      return 'Fadlan geli cinwaan iimayl oo sax ah.';
    case 'auth/operation-not-allowed':
      return 'Gelitaanka Email/Password wali lagama hawlgelin Firebase Console. Fadlan ka daar Authentication -> Sign-in method, ama isticmaal Google.';
    case 'auth/popup-closed-by-user':
      return 'Daaqadda Google waa la xiray ka hor inta aan la dhammaystirin.';
    default:
      return 'Khalad ayaa dhacay intii lagu guda jiray gelitaanka.';
  }
}

export const AuthPage: React.FC<AuthPageProps> = ({ initialMode, onBack, onNavigate }) => {
  const {
    user,
    isVerified,
    loginWithEmail,
    registerWithEmail,
    loginWithGoogle,
    resendVerification,
    refreshVerification,
    logout,
  } = useAuth();
  const { showToast } = useToast();

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const mode = initialMode;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!email.trim() || !password) {
      setErrorMsg('Fadlan buuxi iimaylka iyo erayga sirta ah.');
      return;
    }
    if (mode === 'signup' && !displayName.trim()) {
      setErrorMsg('Fadlan geli magacaaga.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'login') {
        await loginWithEmail(email, password);
        showToast('Si guul leh ayaad u soo gashay!', 'success');
      } else {
        await registerWithEmail(displayName, email, password);
        showToast('Akoonka waa la sameeyay! Fadlan xaqiiji iimaylkaaga.', 'success');
      }
      onBack();
    } catch (err) {
      setErrorMsg(mapAuthErrorToSomali(err));
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setErrorMsg('');
    setBusy(true);
    try {
      await loginWithGoogle();
      showToast('Si guul leh ayaad ku soo gashay Google!', 'success');
      onBack();
    } catch (err) {
      setErrorMsg(mapAuthErrorToSomali(err));
    } finally {
      setBusy(false);
    }
  };

  const handleRefresh = async () => {
    setBusy(true);
    try {
      const verified = await refreshVerification();
      if (verified) {
        showToast('Iimaylkaaga waa la xaqiijiyay!', 'success');
        onBack();
      } else {
        showToast('Wali lama xaqiijin iimaylkaaga. Hubi sanduuqaaga fariimaha.', 'info');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    setBusy(true);
    try {
      await resendVerification();
      showToast('Fariin xaqiijin ah ayaa dib loogu diray iimaylkaaga.', 'success');
    } catch {
      showToast('Khalad ayaa dhacay dirista fariinta xaqiijinta.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#141B24] flex flex-col">
      <header className="sticky top-0 z-30 h-14 bg-[#1F2A38] border-b border-white/10 px-2 sm:px-4 flex items-center gap-2">
        <button
          type="button"
          onClick={onBack}
          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-white hover:bg-white/5 shrink-0"
          aria-label="Dib u noqo"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-base sm:text-lg font-bold text-white truncate">
          {user && !isVerified
            ? 'Xaqiiji Iimaylkaaga'
            : mode === 'login'
            ? 'Soo Gal'
            : 'Is Diiwaangeli'}
        </h1>
      </header>

      <main className="flex-1 overflow-y-auto px-4 py-8 flex items-start sm:items-center justify-center">
        <div className="w-full max-w-md bg-[#1F2A38] border border-white/10 rounded-xl p-5 sm:p-7 space-y-5">
          {user && !isVerified ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3 p-4 rounded-lg bg-[#F59E0B]/10 border border-[#F59E0B]/30 text-sm">
                <ShieldCheck className="w-5 h-5 text-[#F59E0B] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-semibold text-white">Xaqiijinta iimaylka ayaa loo baahan yahay</p>
                  <p className="text-xs text-[#94A3B8] leading-relaxed">
                    Waxaan fariin xaqiijin ah u dirnay <span className="text-white">{user.email}</span>.
                    Fadlan fur linkiga fariinta si aad u furto dhammaan adeegyada, ama si degdeg ah ugu soo gal Google.
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleRefresh}
                  className="w-full min-h-[46px] flex items-center justify-center gap-2 rounded-lg bg-[#0091EA] hover:bg-[#1E88E5] text-white font-semibold text-sm disabled:opacity-60"
                >
                  <RefreshCw className="w-4 h-4" />
                  Waan xaqiijiyay — Hubi hadda
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleResend}
                  className="w-full min-h-[46px] rounded-lg bg-[#232F3E] hover:bg-[#2C3B4E] text-white text-sm font-medium border border-white/10 disabled:opacity-60"
                >
                  Dib u dir fariinta xaqiijinta
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleGoogle}
                  className="w-full min-h-[46px] rounded-lg bg-white text-[#141B24] hover:bg-white/90 text-sm font-semibold disabled:opacity-60"
                >
                  Ku soo gal Google (Xaqiijin Degdeg ah)
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    await logout();
                    onBack();
                  }}
                  className="w-full min-h-[42px] text-xs text-[#94A3B8] hover:text-white"
                >
                  Ka bax akoonkan
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="space-y-1">
                <h2 className="text-xl font-bold text-white">
                  {mode === 'login' ? 'Ku soo dhawoow KP MOVIES AND SERIES' : 'Sameyso Akoon Cusub'}
                </h2>
                <p className="text-sm text-[#94A3B8]">
                  {mode === 'login'
                    ? 'Geli xogtaada si aad u maamusho liiskaaga iyo faallooyinka.'
                    : 'Ku biir KP MOVIES AND SERIES si aad u keydiso filimada iyo taxanayaasha aad jeceshahay.'}
                </p>
              </div>

              <div className="grid grid-cols-2 bg-[#141B24] p-1 rounded-lg">
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg('');
                    onNavigate({ name: 'login' });
                  }}
                  className={`min-h-[42px] rounded-md text-sm font-semibold transition-colors ${
                    mode === 'login' ? 'bg-[#0091EA] text-white' : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  Soo Gal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg('');
                    onNavigate({ name: 'signup' });
                  }}
                  className={`min-h-[42px] rounded-md text-sm font-semibold transition-colors ${
                    mode === 'signup' ? 'bg-[#0091EA] text-white' : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  Is Diiwaangeli
                </button>
              </div>

              {errorMsg && (
                <div className="p-3 rounded-lg bg-[#EF4444]/15 border border-[#EF4444]/40 text-xs text-[#FCA5A5] leading-relaxed">
                  {errorMsg}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === 'signup' && (
                  <div>
                    <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                      Magacaaga
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Tusaale: Axmed Cali"
                        maxLength={100}
                        className="w-full min-h-[46px] pl-10 pr-3.5 rounded-lg bg-[#141B24] border border-white/10 text-sm text-white placeholder-[#94A3B8]/60 focus:outline-none focus:border-[#0091EA]"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Cinwaanka Iimaylka
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="magac@gmail.com"
                      maxLength={200}
                      className="w-full min-h-[46px] pl-10 pr-3.5 rounded-lg bg-[#141B24] border border-white/10 text-sm text-white placeholder-[#94A3B8]/60 focus:outline-none focus:border-[#0091EA]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Erayga Sirta ah
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full min-h-[46px] pl-10 pr-3.5 rounded-lg bg-[#141B24] border border-white/10 text-sm text-white placeholder-[#94A3B8]/60 focus:outline-none focus:border-[#0091EA]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full min-h-[46px] flex items-center justify-center gap-2 rounded-lg bg-[#0091EA] hover:bg-[#1E88E5] text-white font-semibold text-sm disabled:opacity-60"
                >
                  {mode === 'login' ? (
                    <LogIn className="w-4 h-4" />
                  ) : (
                    <UserPlus className="w-4 h-4" />
                  )}
                  {busy ? 'Sug...' : mode === 'login' ? 'Soo Gal' : 'Is Diiwaangeli'}
                </button>
              </form>

              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-white/10" />
                <span className="px-3 text-xs text-[#94A3B8]">ama</span>
                <div className="flex-grow border-t border-white/10" />
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={handleGoogle}
                className="w-full min-h-[46px] flex items-center justify-center gap-2.5 rounded-lg bg-[#232F3E] hover:bg-[#2C3B4E] border border-white/10 text-white text-sm font-medium disabled:opacity-60"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                Ku soo gal Google
              </button>
            </>
          )}
        </div>
      </main>
    </div>
  );
};
