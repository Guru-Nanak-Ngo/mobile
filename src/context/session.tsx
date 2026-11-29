import * as Device from 'expo-device';
import { createContext, use, useEffect, useState, type PropsWithChildren } from 'react';
import { Platform } from 'react-native';

import { AllowedRoles } from '@/constants/api';
import { ApiError, setUnauthorizedHandler } from '@/lib/api-client';
import * as authApi from '@/lib/auth-api';
import { clearStoredToken, getStoredToken, setStoredToken } from '@/lib/token-storage';

type SessionState =
  | { status: 'loading' }
  | { status: 'signed-out' }
  /** `profile` is null when a stored token was restored while offline. */
  | { status: 'signed-in'; token: string; profile: authApi.Profile | null };

type SessionContextValue = {
  session: SessionState;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const SessionContext = createContext<SessionContextValue | null>(null);

export function useSession() {
  const value = use(SessionContext);
  if (!value) {
    throw new Error('useSession must be used inside <SessionProvider>');
  }
  return value;
}

function hasAllowedRole(roles: string[]) {
  return roles.some((role) => (AllowedRoles as readonly string[]).includes(role));
}

function deviceName() {
  const model = Device.modelName ?? Platform.OS;
  return `${model} (Front desk app)`.slice(0, 100);
}

const NOT_ALLOWED_MESSAGE =
  'This app is for front-desk staff, doctors and lab technicians. Your account does not have access.';

export function SessionProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<SessionState>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;

    async function restore() {
      const token = await getStoredToken().catch(() => null);
      if (!token) {
        if (!cancelled) setSession({ status: 'signed-out' });
        return;
      }

      try {
        const profile = await authApi.fetchProfile(token);
        if (!hasAllowedRole(profile.roles)) {
          await clearStoredToken();
          if (!cancelled) setSession({ status: 'signed-out' });
          return;
        }
        if (!cancelled) setSession({ status: 'signed-in', token, profile });
      } catch (error) {
        if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
          await clearStoredToken();
          if (!cancelled) setSession({ status: 'signed-out' });
        } else if (!cancelled) {
          // Offline or server hiccup: keep the user signed in and retry on the next request.
          setSession({ status: 'signed-in', token, profile: null });
        }
      }
    }

    restore();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearStoredToken().catch(() => {});
      setSession({ status: 'signed-out' });
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  async function signIn(email: string, password: string) {
    const result = await authApi.login({
      email: email.trim(),
      password,
      device_name: deviceName(),
    });

    if (!hasAllowedRole(result.roles)) {
      await authApi.logout(result.token).catch(() => {});
      throw new ApiError(NOT_ALLOWED_MESSAGE, 403);
    }

    await setStoredToken(result.token);
    setSession({
      status: 'signed-in',
      token: result.token,
      profile: { user: result.user, roles: result.roles, permissions: result.permissions },
    });
  }

  async function signOut() {
    if (session.status === 'signed-in') {
      // Best effort: revoke the token server-side, but always sign out locally.
      await authApi.logout(session.token).catch(() => {});
    }
    await clearStoredToken().catch(() => {});
    setSession({ status: 'signed-out' });
  }

  return <SessionContext value={{ session, signIn, signOut }}>{children}</SessionContext>;
}
