import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScanFlow } from '@/components/scan/scan-flow';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Icon } from '@/components/ui/icon';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import type { ScanMode } from '@/hooks/use-tag-scan';
import { useTheme } from '@/hooks/use-theme';

const MODE_TITLES: Record<ScanMode, string> = {
  standard: 'Identify patient',
  emergency: 'Emergency admission',
  lab: 'Verify patient',
  checkout: 'Check out patient',
};

function parseMode(value: string | undefined): ScanMode {
  return value === 'emergency' || value === 'lab' || value === 'checkout' ? value : 'standard';
}

function close() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

/**
 * Full-screen scanner for flows that aren't a tab (Emergency admission) and for deep links.
 * The everyday stations (Check in, Check out, Verify) live in the tab bar.
 */
export default function ScanScreen() {
  const { mode: modeParam } = useLocalSearchParams<{ mode?: string }>();
  const mode = parseMode(modeParam);
  const theme = useTheme();

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <View style={styles.headerTitle}>
            {mode === 'emergency' && <Icon name="emergency" size={22} color={theme.danger} />}
            <ThemedText type="smallBold" style={styles.headerText}>
              {MODE_TITLES[mode]}
            </ThemedText>
          </View>
          <Pressable
            onPress={close}
            accessibilityRole="button"
            accessibilityLabel="Close scanner"
            hitSlop={Spacing.two}
            style={[styles.closeButton, { backgroundColor: theme.backgroundElement }]}>
            <Icon name="close" size={20} color={theme.text} />
          </Pressable>
        </View>
        <ScanFlow mode={mode} active onExit={close} />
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
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
  },
  headerTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  headerText: {
    fontSize: 18,
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
