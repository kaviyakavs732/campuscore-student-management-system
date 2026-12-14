import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api } from '../lib/api.ts';
import { auth, signInWithGoogle, signOutFirebase } from '../lib/firebase.ts';
import type { AuthUser, RegisterPayload, Student } from '../types/student.ts';

interface AuthContextValue {
  user: AuthUser | null;
  studentProfile: Student | null;
  loading: boolean;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerAccount: (payload: RegisterPayload) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [studentProfile, setStudentProfile] = useState<Student | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshProfile = useCallback(async () => {
    try {
      await auth.authStateReady();
      const response = await api.get<{ user: AuthUser; student: Student | null }>('/auth/me');
      setUser(response.data.user);
      setStudentProfile(response.data.student);
    } catch {
      setUser(null);
      setStudentProfile(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshProfile();
  }, [refreshProfile]);

  const loginWithEmail = useCallback(
    async (email: string, password: string) => {
      await api.post('/auth/login', { email, password });
      await refreshProfile();
    },
    [refreshProfile],
  );

  const registerAccount = useCallback(
    async (payload: RegisterPayload) => {
      await api.post('/auth/register', payload);
      await refreshProfile();
    },
    [refreshProfile],
  );

  const loginWithGoogle = useCallback(async () => {
    const credential = await signInWithGoogle();
    const idToken = await credential.user.getIdToken();
    const response = await api.post<{ user: AuthUser; student: Student | null }>(
      '/auth/google',
      {},
      {
        headers: {
          Authorization: `Bearer ${idToken}`,
        },
      },
    );
    setUser(response.data.user);
    setStudentProfile(response.data.student);
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Ignore logout network error
    }
    try {
      await signOutFirebase();
    } catch {
      // Ignore Firebase sign-out error
    }
    setUser(null);
    setStudentProfile(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        studentProfile,
        loading,
        loginWithEmail,
        registerAccount,
        loginWithGoogle,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
