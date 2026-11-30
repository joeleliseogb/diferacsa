'use client';

import * as Sentry from '@sentry/nextjs';
import { useRouter } from 'next/navigation';
import React, { createContext, useContext, useEffect, useState } from 'react';
import { invalidatePermissionsCache } from '@/lib/auth-service';
import { authenticateUser, authenticateWithPin } from '@/lib/servicios';
import type { User } from '@/lib/user-service';
import { getUserLastWorkLocation, type UserWorkLocation } from '@/lib/user-work-location';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  lastWorkLocation: UserWorkLocation | null;
  loginWithPassword: (emailOrName: string, password: string) => Promise<boolean>;
  loginWithPin: (userId: string, pin: string) => Promise<boolean>;
  loginAsDemoUser: (user: User) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);
const AUTH_USER_KEY = 'simplygest:auth_user';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [lastWorkLocation, setLastWorkLocation] = useState<UserWorkLocation | null>(null);
  const router = useRouter();

  useEffect(() => {
    let active = true;

    async function hydrateSession() {
      try {
        const res = await fetch('/api/auth/session', { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (active && data.authenticated && data.user) {
            const sessionUser = data.user as User;
            setUser(sessionUser);
            Sentry.setUser({ id: sessionUser.id, username: sessionUser.username });
            setLastWorkLocation(getUserLastWorkLocation(sessionUser.id));
            localStorage.setItem(AUTH_USER_KEY, JSON.stringify(sessionUser));
            return;
          }
        }
      } catch {
        // continuar sin sesión remota si falló red
      }

      if (active) {
        setUser(null);
        Sentry.setUser(null);
        setLastWorkLocation(null);
        localStorage.removeItem(AUTH_USER_KEY);
      }
    }

    hydrateSession().finally(() => {
      if (active) setLoading(false);
    });

    return () => {
      active = false;
    };
  }, []);

  const navigateToResumeWork = (userId: string) => {
    const savedLocation = getUserLastWorkLocation(userId);
    setLastWorkLocation(savedLocation);
    const targetPath = savedLocation?.path || '/dashboard';
    router.push(targetPath);
  };

  const loginWithPassword = async (emailOrName: string, password: string): Promise<boolean> => {
    setLoading(true);
    try {
      const authenticated = await authenticateUser(emailOrName, password);
      if (authenticated) {
        invalidatePermissionsCache();
        setUser(authenticated);
        Sentry.setUser({ id: authenticated.id, username: authenticated.username });
        localStorage.setItem(AUTH_USER_KEY, JSON.stringify(authenticated));
        localStorage.removeItem('simplygest:logged_out');
        window.dispatchEvent(new Event('permissions-updated'));
        navigateToResumeWork(authenticated.id);
        return true;
      }
      return false;
    } finally {
      setLoading(false);
    }
  };

  const loginWithPin = async (userId: string, pin: string): Promise<boolean> => {
    setLoading(true);
    try {
      const authenticated = await authenticateWithPin(userId, pin);
      if (authenticated) {
        invalidatePermissionsCache();
        setUser(authenticated);
        Sentry.setUser({ id: authenticated.id, username: authenticated.username });
        localStorage.setItem(AUTH_USER_KEY, JSON.stringify(authenticated));
        localStorage.removeItem('simplygest:logged_out');
        window.dispatchEvent(new Event('permissions-updated'));
        navigateToResumeWork(authenticated.id);
        return true;
      }
      return false;
    } finally {
      setLoading(false);
    }
  };

  const loginAsDemoUser = (demoUser: User) => {
    setUser(demoUser);
    localStorage.setItem(AUTH_USER_KEY, JSON.stringify(demoUser));
    navigateToResumeWork(demoUser.id);
  };

  const logout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // limpiar estado local aunque falle la red
    }
    invalidatePermissionsCache();
    setUser(null);
    Sentry.setUser(null);
    localStorage.removeItem(AUTH_USER_KEY);
    localStorage.setItem('simplygest:logged_out', 'true');
    router.push('/login');
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        lastWorkLocation,
        loginWithPassword,
        loginWithPin,
        loginAsDemoUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth debe usarse dentro de un AuthProvider');
  }
  return context;
}
