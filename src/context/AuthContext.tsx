import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import { auth, googleProvider } from '../firebase';
import { TeacherProfile, UserRole } from '../types';
import { detectUserRole, syncUserProfile } from '../services/schoolService';

interface AuthContextValue {
  user: User | null;
  role: UserRole;
  teacherProfile: TeacherProfile | null;
  loading: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  refreshRole: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<UserRole>('parent');
  const [teacherProfile, setTeacherProfile] = useState<TeacherProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const loadRole = async (currentUser: User) => {
    await syncUserProfile(currentUser);
    const detected = await detectUserRole(currentUser);
    setRole(detected.role);
    setTeacherProfile(detected.teacherProfile);
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setLoading(true);
      setAuthError(null);
      if (currentUser) {
        setUser(currentUser);
        try {
          await loadRole(currentUser);
        } catch (err) {
          console.error('Failed to sync profile/role:', err);
          setAuthError("Impossible de charger votre profil d'accès.");
        }
      } else {
        setUser(null);
        setRole('parent');
        setTeacherProfile(null);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const signInWithGoogle = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Erreur lors de la connexion Google.';
      if (!message.includes('popup-closed-by-user')) {
        setAuthError(
          'Connexion Google interrompue. Veuillez autoriser les popups et réessayer.'
        );
      }
    }
  };

  const logout = async () => {
    await signOut(auth);
  };

  const refreshRole = async () => {
    if (user) {
      await loadRole(user);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        role,
        teacherProfile,
        loading,
        authError,
        signInWithGoogle,
        logout,
        refreshRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
