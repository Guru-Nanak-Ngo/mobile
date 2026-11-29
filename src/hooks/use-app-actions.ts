import type { Href } from 'expo-router';

import type { IconName } from '@/components/ui/icon';
import type { ThemeColor } from '@/constants/theme';
import { useCan } from '@/hooks/use-can';

export type AppActionKey = 'identify' | 'checkout' | 'notes' | 'verify' | 'emergency';

export type AppAction = {
  key: AppActionKey;
  /** Short name for the tab bar. */
  tabLabel: string;
  /** Full name for headers, home tiles and the drawer. */
  title: string;
  description: string;
  icon: IconName;
  accent: ThemeColor;
  href: Href;
  /** Tabs are always-available stations; non-tab actions open as full-screen flows. */
  isTab: boolean;
};

/**
 * What the signed-in user can do, derived from their permissions. This single list drives
 * the tab bar, the home tiles and the drawer so the three always agree.
 *
 * - Receptionist: Check in, Check out, Emergency
 * - Doctor: Scan, Record
 * - Lab technician: Verify
 */
export function useAppActions() {
  // Hooks must run unconditionally, so read every permission first.
  const canScan = useCan('tags.scan');
  const canPair = useCan('tags.assign');
  const canCheckout = useCan('visits.checkout');
  const canTakeNotes = useCan('consultations.conduct');
  const canCollect = useCan('lab_orders.collect');
  const canRecordResults = useCan('lab_orders.record_results');

  const isReception = canPair;
  const actions: AppAction[] = [];

  if (canScan && (canPair || canTakeNotes)) {
    actions.push({
      key: 'identify',
      tabLabel: isReception ? 'Check in' : 'Scan',
      title: isReception ? 'Check in patient' : 'Scan patient',
      description: isReception
        ? 'Scan the wristband to confirm identity, check in appointments or pair a new tag.'
        : "Scan the wristband to confirm who they are and open today's consultation.",
      icon: 'scan',
      accent: 'tint',
      href: '/identify',
      isTab: true,
    });
  }

  if (canTakeNotes) {
    actions.push({
      key: 'notes',
      tabLabel: 'Record',
      title: 'Record consultation',
      description: 'Record the conversation; the server transcribes it and drafts the notes.',
      icon: 'mic',
      accent: 'danger',
      href: '/notes',
      isTab: true,
    });
  }

  if (canScan && canCheckout) {
    actions.push({
      key: 'checkout',
      tabLabel: 'Check out',
      title: 'Check out patient',
      description: 'Scan the card when they leave: see what is still open, check out and free the card.',
      icon: 'checkout',
      accent: 'success',
      href: '/checkout',
      isTab: true,
    });
  }

  if (canCollect || canRecordResults) {
    actions.push({
      key: 'verify',
      tabLabel: 'Verify',
      title: 'Verify patient',
      description: 'Scan the wristband to confirm the patient is admitted and is who they say they are.',
      icon: 'verify',
      accent: 'success',
      href: '/verify',
      isTab: true,
    });
  }

  if (canPair) {
    actions.push({
      key: 'emergency',
      tabLabel: 'Emergency',
      title: 'Emergency admission',
      description: 'Scan a wristband; new tags open an emergency visit when paired.',
      icon: 'emergency',
      accent: 'danger',
      href: { pathname: '/scan', params: { mode: 'emergency' } },
      isTab: false,
    });
  }

  const byKey = (key: AppActionKey) => actions.find((action) => action.key === key) ?? null;

  return { actions, byKey };
}
