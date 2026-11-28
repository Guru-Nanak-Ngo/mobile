import { StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Icon, type IconName } from '@/components/ui/icon';
import type { ThemeColor } from '@/constants/theme';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type BannerLevel = 'info' | 'success' | 'warning' | 'danger';

const LEVELS: Record<BannerLevel, { fg: ThemeColor; bg: ThemeColor; icon: IconName }> = {
  info: { fg: 'textSecondary', bg: 'backgroundSelected', icon: 'info' },
  success: { fg: 'success', bg: 'successBackground', icon: 'success' },
  warning: { fg: 'warning', bg: 'warningBackground', icon: 'warning' },
  danger: { fg: 'danger', bg: 'dangerBackground', icon: 'warning' },
};

export function AlertBanner({ level, message }: { level: BannerLevel; message: string }) {
  const theme = useTheme();
  const { fg, bg, icon } = LEVELS[level];

  return (
    <ThemedView type={bg} style={styles.banner} accessibilityLiveRegion="polite">
      <Icon name={icon} size={18} color={theme[fg]} />
      <ThemedText type="small" themeColor={fg} style={styles.text}>
        {message}
      </ThemedText>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Spacing.three,
  },
  text: {
    flex: 1,
  },
});
