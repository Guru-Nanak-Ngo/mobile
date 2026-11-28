import type { PropsWithChildren, ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Icon, type IconName } from '@/components/ui/icon';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type OutcomeTone = 'success' | 'danger' | 'warning' | 'neutral';

type ScanOutcomeProps = PropsWithChildren<{
  tone: OutcomeTone;
  icon: IconName;
  title: string;
  message?: string;
  /** Extra content between the message and the actions (cards, attempt counters…). */
  details?: ReactNode;
}>;

/** Full-width result panel used for every non-camera state of the scan flow. */
export function ScanOutcome({ tone, icon, title, message, details, children }: ScanOutcomeProps) {
  const theme = useTheme();
  const palette = {
    success: { fg: theme.success, bg: theme.successBackground },
    danger: { fg: theme.danger, bg: theme.dangerBackground },
    warning: { fg: theme.warning, bg: theme.warningBackground },
    neutral: { fg: theme.textSecondary, bg: theme.backgroundElement },
  }[tone];

  return (
    <View style={styles.container} accessibilityLiveRegion="polite">
      <View style={styles.header}>
        <View style={[styles.badge, { backgroundColor: palette.bg }]}>
          <Icon name={icon} size={36} color={palette.fg} />
        </View>
        <ThemedText type="subtitle" style={styles.title}>
          {title}
        </ThemedText>
        {message ? (
          <ThemedText themeColor="textSecondary" style={styles.message}>
            {message}
          </ThemedText>
        ) : null}
      </View>

      {details}

      <ThemedView style={styles.actions}>{children}</ThemedView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.four,
  },
  header: {
    alignItems: 'center',
    gap: Spacing.two,
  },
  badge: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.two,
  },
  title: {
    fontSize: 26,
    lineHeight: 32,
    textAlign: 'center',
  },
  message: {
    textAlign: 'center',
  },
  actions: {
    gap: Spacing.two,
  },
});
