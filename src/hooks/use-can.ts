import { useSession } from '@/context/session';

/**
 * UI-only permission check against the profile from /auth/me. The server still
 * enforces every permission. Super admins pass every check (backend Gate::before);
 * an offline session with no profile shows actions and lets the server decide.
 */
export function useCan(permission: string) {
  const { session } = useSession();
  if (session.status !== 'signed-in') return false;
  if (!session.profile) return true;
  return session.profile.roles.includes('super_admin') || session.profile.permissions.includes(permission);
}
