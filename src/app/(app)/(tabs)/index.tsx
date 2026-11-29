import { Link, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { Icon, type IconName } from '@/components/ui/icon';
import { BottomTabInset, MaxContentWidth, Spacing, type ThemeColor } from '@/constants/theme';
import { useSession } from '@/context/session';
import { useCan } from '@/hooks/use-can';
import { useTheme } from '@/hooks/use-theme';

function formatRole(role: string) {
  return role.replace(/_/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase());
}

export default function HomeScreen() {
  const { session, signOut } = useSession();
  const [signingOut, setSigningOut] = useState(false);

  const profile = session.status === 'signed-in' ? session.profile : null;
  const canScan = useCan('tags.scan');
  const canPair = useCan('tags.assign');
  const canTakeNotes = useCan('consultations.conduct');
  // POST /lab/scan accepts either lab permission.
  const canCollect = useCan('lab_orders.collect');
  const canRecordResults = useCan('lab_orders.record_results');
  const canLabVerify = canCollect || canRecordResults;
  // Lab technicians also hold tags.scan, but their only job here is the lab verification.
  const showIdentify = canScan && (canPair || canTakeNotes);
  // POST /visits/checkout/scan needs both permissions.
  const canCheckout = useCan('visits.checkout');
  const showCheckout = canScan && canCheckout;

  async function handleSignOut() {
    setSigningOut(true);
    await signOut();
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ThemedView style={styles.header}>
          <ThemedText type="small" themeColor="textSecondary">
            Signed in as
          </ThemedText>
          <ThemedText type="subtitle">{profile?.user.name ?? 'Staff'}</ThemedText>
          {profile ? (
            <ThemedText themeColor="textSecondary">
              {profile.roles.map(formatRole).join(', ')}
              {profile.user.employee_no ? ` · ${profile.user.employee_no}` : ''}
            </ThemedText>
          ) : (
            <ThemedText themeColor="textSecondary">Offline — profile will refresh when connected.</ThemedText>
          )}
        </ThemedView>

        <View style={styles.actions}>
          {canLabVerify && (
            <ActionTile
              href={{ pathname: '/scan', params: { mode: 'lab' } }}
              icon="scan"
              accent="success"
              title="Verify patient"
              description="Scan the wristband to confirm the patient is admitted and is who they say they are."
            />
          )}
          {showIdentify && (
            <ActionTile
              href={{ pathname: '/scan', params: { mode: 'standard' } }}
              icon="scan"
              accent="tint"
              title={canTakeNotes ? 'Scan patient' : 'Identify patient'}
              description={
                canTakeNotes
                  ? "Scan the wristband, confirm who they are, then start or open today's consultation."
                  : 'Scan the wristband to confirm who they are, check them in, or pair a new tag.'
              }
            />
          )}
          {showCheckout && (
            <ActionTile
              href={{ pathname: '/scan', params: { mode: 'checkout' } }}
              icon="checkout"
              accent="success"
              title="Check out patient"
              description="Scan the card when they leave: see unpaid bills or uncollected items, check out, and free the card."
            />
          )}
          {canTakeNotes && (
            <ActionTile
              href="/consultation/active"
              icon="mic"
              accent="danger"
              title="Take notes"
              description="Join your current consultation (started here or from the web queue) and record it."
            />
          )}
          {canPair && (
            <ActionTile
              href={{ pathname: '/scan', params: { mode: 'emergency' } }}
              icon="emergency"
              accent="danger"
              title="Emergency admission"
              description="Scan a wristband; new tags open an emergency visit when paired."
            />
          )}
        </View>

        <Button title="Sign out" variant="secondary" onPress={handleSignOut} loading={signingOut} />
      </SafeAreaView>
    </ThemedView>
  );
}

type ActionTileProps = {
  href: Href;
  icon: IconName;
  accent: ThemeColor;
  title: string;
  description: string;
};

function ActionTile({ href, icon, accent, title, description }: ActionTileProps) {
  const theme = useTheme();

  return (
    <Link href={href} asChild>
      <Pressable
        accessibilityRole="button"
        style={({ pressed }) => [
          styles.tile,
          { backgroundColor: theme.backgroundElement, opacity: pressed ? 0.8 : 1 },
        ]}>
        <View style={[styles.tileIcon, { backgroundColor: theme[accent] }]}>
          <Icon name={icon} size={28} color={theme.onTint} />
        </View>
        <View style={styles.tileText}>
          <ThemedText type="smallBold" style={styles.tileTitle}>
            {title}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {description}
          </ThemedText>
        </View>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
  },
  safeArea: {
    flex: 1,
    maxWidth: MaxContentWidth,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.five,
    paddingBottom: BottomTabInset + Spacing.three,
    gap: Spacing.four,
  },
  header: {
    gap: Spacing.one,
  },
  actions: {
    flex: 1,
    gap: Spacing.three,
  },
  tile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.four,
    borderRadius: Spacing.four,
  },
  tileIcon: {
    width: 56,
    height: 56,
    borderRadius: Spacing.three,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileText: {
    flex: 1,
    gap: Spacing.one,
  },
  tileTitle: {
    fontSize: 18,
    lineHeight: 24,
  },
});
