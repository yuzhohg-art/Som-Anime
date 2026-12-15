import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { FIELD_LIMITS, MASTER_ADMIN_EMAIL, UserProfile } from '../types/anime';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  isAdmin: boolean;
  isVerified: boolean;
  isMasterEmailUnverified: boolean;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (displayName: string, email: string, password: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  resendVerification: () => Promise<void>;
  refreshVerification: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const syncPromiseRef = React.useRef<{ uid: string; promise: Promise<UserProfile | null> } | null>(null);

  const syncUserProfile = useCallback(async (firebaseUser: User): Promise<UserProfile | null> => {
    if (!firebaseUser.emailVerified) {
      return null;
    }

    if (syncPromiseRef.current && syncPromiseRef.current.uid === firebaseUser.uid) {
      return syncPromiseRef.current.promise;
    }

    const runSync = async (): Promise<UserProfile | null> => {
      const emailLower = (firebaseUser.email || '').trim().toLowerCase();
      const assignedRole: 'admin' | 'user' =
        emailLower === MASTER_ADMIN_EMAIL ? 'admin' : 'user';
      const userPath = `users/${firebaseUser.uid}`;
      const ref = doc(db, 'users', firebaseUser.uid);

      let snap;
      try {
        snap = await getDoc(ref);
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, userPath);
      }

      const safeName =
        (firebaseUser.displayName || emailLower.split('@')[0] || 'Isticmaale')
          .trim()
          .slice(0, FIELD_LIMITS.DISPLAY_NAME_MAX) || 'Isticmaale';

      if (!snap.exists()) {
        const newProfile = {
          uid: firebaseUser.uid,
          email: emailLower,
          displayName: safeName,
          role: assignedRole,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        try {
          await setDoc(ref, newProfile);
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, userPath);
        }
        return {
          uid: firebaseUser.uid,
          email: emailLower,
          displayName: safeName,
          role: assignedRole,
        };
      }

      const existing = snap.data() as UserProfile;
      if (assignedRole === 'admin' && existing.role !== 'admin') {
        try {
          await updateDoc(ref, {
            role: 'admin',
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, userPath);
        }
        return { ...existing, role: 'admin' };
      }
      return existing;
    };

    const promise = runSync().finally(() => {
      if (syncPromiseRef.current?.promise === promise) {
        syncPromiseRef.current = null;
      }
    });
    syncPromiseRef.current = { uid: firebaseUser.uid, promise };
    return promise;
  }, []);

  useEffect(() => {
    let active = true;
    const safetyTimer = window.setTimeout(() => {
      if (active) {
        setAuthReady(true);
      }
    }, 1500);

    let unsub: (() => void) | undefined;
    try {
      unsub = onAuthStateChanged(
        auth,
        (currentUser) => {
          if (!active) return;
          window.clearTimeout(safetyTimer);
          setUser(currentUser);
          setAuthReady(true);

          if (currentUser && currentUser.emailVerified) {
            syncUserProfile(currentUser)
              .then((prof) => {
                if (active) setProfile(prof);
              })
              .catch((err) => {
                console.error(err);
                if (active) setProfile(null);
              });
          } else {
            setProfile(null);
          }
        },
        (err) => {
          console.error('Auth state error:', err);
          if (!active) return;
          window.clearTimeout(safetyTimer);
          setAuthReady(true);
        }
      );
    } catch (err) {
      console.error('Auth init error:', err);
      window.clearTimeout(safetyTimer);
      setAuthReady(true);
    }

    return () => {
      active = false;
      window.clearTimeout(safetyTimer);
      unsub?.();
    };
  }, [syncUserProfile]);

  const loginWithEmail = useCallback(async (email: string, password: string) => {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    if (cred.user.emailVerified) {
      const prof = await syncUserProfile(cred.user);
      setProfile(prof);
    }
  }, [syncUserProfile]);

  const registerWithEmail = useCallback(
    async (displayName: string, email: string, password: string) => {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      const cleanName = displayName.trim().slice(0, FIELD_LIMITS.DISPLAY_NAME_MAX);
      if (cleanName) {
        await updateProfile(cred.user, { displayName: cleanName });
      }
      try {
        await sendEmailVerification(cred.user);
      } catch {
        // Verification email best-effort
      }
    },
    []
  );

  const loginWithGoogle = useCallback(async () => {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const cred = await signInWithPopup(auth, provider);
    if (cred.user.emailVerified) {
      const prof = await syncUserProfile(cred.user);
      setProfile(prof);
    }
  }, [syncUserProfile]);

  const logout = useCallback(async () => {
    await signOut(auth);
    setProfile(null);
  }, []);

  const resendVerification = useCallback(async () => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
  }, []);

  const refreshVerification = useCallback(async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    await reload(auth.currentUser);
    await auth.currentUser.getIdToken(true);
    const refreshed = auth.currentUser;
    setUser({ ...refreshed } as User);
    if (refreshed.emailVerified) {
      const prof = await syncUserProfile(refreshed);
      setProfile(prof);
      return true;
    }
    return false;
  }, [syncUserProfile]);

  const emailLower = (user?.email || '').toLowerCase();
  const isVerified = Boolean(user && user.emailVerified);
  const isAdmin = Boolean(isVerified && emailLower === MASTER_ADMIN_EMAIL);
  const isMasterEmailUnverified = Boolean(user && !user.emailVerified && emailLower === MASTER_ADMIN_EMAIL);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        authReady,
        isAdmin,
        isVerified,
        isMasterEmailUnverified,
        loginWithEmail,
        registerWithEmail,
        loginWithGoogle,
        logout,
        resendVerification,
        refreshVerification,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
