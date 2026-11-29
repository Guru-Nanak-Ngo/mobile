import Constants from 'expo-constants';
import { router } from 'expo-router';
import type { DrawerContentComponentProps } from 'expo-router/drawer';
import { useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { Icon, type IconName } from '@/components/ui/icon';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/context/session';
import { useAppActions } from '@/hooks/use-app-actions';
import { useTheme } from '@/hooks/use-theme';

function formatRole(role: string) {
  return role.replace(/_/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase());
}

function initials(name: string) {
  return name
    .replace(/^(dr|mr|mrs|ms)\.?\s+/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
}

/** Side drawer: who is signed in, shortcuts to every action, and Sign out. */
export function AppDrawerContent({ navigation }: DrawerContentComponentProps) {
  const theme = useTheme();
  const { session, signOut } = useSession();
  const { actions } = useAppActions();
  const [signingOut, setSigningOut] = useState(false);

  const profile = session.status === 'signed-in' ? session.profile : null;
  const name = profile?.user.name ?? 'Staff member';

  function go(href: Parameters<typeof router.navigate>[0]) {
    navigation.closeDrawer();
    router.navigate(href);
  }

  async function doSignOut() {
    setSigningOut(true);
    navigation.closeDrawer();
    await signOut();
  }

  function confirmSignOut() {
    if (Platform.OS === 'web') {
      if (window.confirm('Sign out of this device?')) void doSignOut();
      return;
    }
    Alert.alert('Sign out?', 'You will need to sign in again to use the app on this device.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => void doSignOut() },
    ]);
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={styles.profile}>
            <View style={[styles.avatar, { backgroundColor: theme.tint }]}>
              <ThemedText type="smallBold" style={[styles.avatarText, { color: theme.onTint }]}>
                {initials(name) || '?'}
              </ThemedText>
            </View>
            <ThemedText type="smallBold" style={styles.name}>
              {name}
            </ThemedText>
            {profile ? (
              <>
                <ThemedText type="small" themeColor="textSecondary">
                  {profile.roles.map(formatRole).join(', ')}
                  {profile.user.employee_no ? ` · ${profile.user.employee_no}` : ''}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                  {profile.user.email}
                </ThemedText>
              </>
            ) : (
              <ThemedText type="small" themeColor="textSecondary">
                Offline: profile will refresh when connected.
              </ThemedText>
            )}
          </View>

          <View style={[styles.divider, { backgroundColor: theme.border }]} />

          <View style={styles.items}>
            <DrawerRow icon="home" label="Home" onPress={() => go('/')} />
            {actions.map((action) => (
              <DrawerRow key={action.key} icon={action.icon} label={action.title} onPress={() => go(action.href)} />
            ))}
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <Button title="Sign out" variant="secondary" onPress={confirmSignOut} loading={signingOut} />
          <ThemedText type="small" themeColor="textSecondary" style={styles.version}>
            Guru Nanak HMS · v{Constants.expoConfig?.version ?? '1.0.0'}
          </ThemedText>
        </View>
      </SafeAreaView>
    </ThemedView>
  );
}

function DrawerRow({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: theme.backgroundElement }]}>
      <Icon name={icon} size={22} color={theme.textSecondary} />
      <ThemedText type="smallBold" style={styles.rowLabel}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  scroll: {
    padding: Spacing.four,
    gap: Spacing.four,
  },
  profile: {
    gap: Spacing.one,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.two,
  },
  avatarText: {
    fontSize: 20,
    lineHeight: 26,
  },
  name: {
    fontSize: 18,
    lineHeight: 24,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  items: {
    gap: Spacing.one,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.two,
    borderRadius: Spacing.three,
  },
  rowLabel: {
    flex: 1,
    fontSize: 16,
  },
  footer: {
    padding: Spacing.four,
    gap: Spacing.two,
  },
  version: {
    textAlign: 'center',
  },
});
