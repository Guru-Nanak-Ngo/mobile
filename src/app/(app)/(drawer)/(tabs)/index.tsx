import { Link, type Href } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenHeader } from '@/components/navigation/screen-header';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Icon, type IconName } from '@/components/ui/icon';
import { BottomTabInset, MaxContentWidth, Spacing, type ThemeColor } from '@/constants/theme';
import { useSession } from '@/context/session';
import { useAppActions } from '@/hooks/use-app-actions';
import { useTheme } from '@/hooks/use-theme';

function formatRole(role: string) {
  return role.replace(/_/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase());
}

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

/** Home: who's signed in and a named tile for every action this user can perform. */
export default function HomeScreen() {
  const { session } = useSession();
  const { actions } = useAppActions();
  const profile = session.status === 'signed-in' ? session.profile : null;
  const firstName = profile?.user.name.replace(/^(dr|mr|mrs|ms)\.?\s+/i, '').split(' ')[0];

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <ScreenHeader
          title={firstName ? `${greeting()}, ${firstName}` : greeting()}
          subtitle={
            profile
              ? `${profile.roles.map(formatRole).join(', ')}${profile.user.employee_no ? ` · ${profile.user.employee_no}` : ''}`
              : 'Offline: profile will refresh when connected'
          }
        />
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: Spacing.four + BottomTabInset }]}>
          <ThemedText type="smallBold" themeColor="textSecondary">
            What do you want to do?
          </ThemedText>
          {actions.map((action) => (
            <ActionTile
              key={action.key}
              href={action.href}
              icon={action.icon}
              accent={action.accent}
              title={action.title}
              description={action.description}
            />
          ))}
          {actions.length === 0 && (
            <ThemedText themeColor="textSecondary">
              Your account doesn&apos;t have any actions in this app. Contact the hospital administrator.
            </ThemedText>
          )}
        </ScrollView>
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
        accessibilityLabel={title}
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
        <Icon name="chevronRight" size={22} color={theme.textSecondary} />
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
  },
  content: {
    padding: Spacing.four,
    paddingTop: Spacing.two,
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
