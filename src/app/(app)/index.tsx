import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useSession } from '@/context/session';

function formatRole(role: string) {
  return role.replace(/_/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase());
}

export default function HomeScreen() {
  const { session, signOut } = useSession();
  const [signingOut, setSigningOut] = useState(false);

  const profile = session.status === 'signed-in' ? session.profile : null;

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
          <ThemedText type="subtitle">{profile?.user.name ?? 'Front desk'}</ThemedText>
          {profile ? (
            <ThemedText themeColor="textSecondary">
              {profile.roles.map(formatRole).join(', ')}
              {profile.user.employee_no ? ` · ${profile.user.employee_no}` : ''}
            </ThemedText>
          ) : (
            <ThemedText themeColor="textSecondary">Offline — profile will refresh when connected.</ThemedText>
          )}
        </ThemedView>

        <ThemedView type="backgroundElement" style={styles.card}>
          <ThemedText type="smallBold">Patient check-in</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            QR scanning for patient identification is coming next.
          </ThemedText>
        </ThemedView>

        <Button title="Sign out" variant="secondary" onPress={handleSignOut} loading={signingOut} />
      </SafeAreaView>
    </ThemedView>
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
  card: {
    flex: 1,
    gap: Spacing.two,
    padding: Spacing.four,
    borderRadius: Spacing.four,
  },
});
