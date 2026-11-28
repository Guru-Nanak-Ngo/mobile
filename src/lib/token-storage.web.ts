const TOKEN_KEY = 'auth_token';

/**
 * Web: sessionStorage, per backend guidance (shared hospital workstations shouldn't
 * keep tokens after the tab closes). Guarded because web output is server-rendered.
 */
function storage(): Storage | null {
  return typeof window === 'undefined' ? null : window.sessionStorage;
}

export async function getStoredToken(): Promise<string | null> {
  return storage()?.getItem(TOKEN_KEY) ?? null;
}

export async function setStoredToken(token: string): Promise<void> {
  storage()?.setItem(TOKEN_KEY, token);
}

export async function clearStoredToken(): Promise<void> {
  storage()?.removeItem(TOKEN_KEY);
}
