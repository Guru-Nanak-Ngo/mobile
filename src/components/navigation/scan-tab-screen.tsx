import { useIsFocused } from 'expo-router';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenHeader } from '@/components/navigation/screen-header';
import { ScanFlow } from '@/components/scan/scan-flow';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth } from '@/constants/theme';
import type { ScanMode } from '@/hooks/use-tag-scan';

type ScanTabScreenProps = {
  mode: ScanMode;
  title: string;
  subtitle: string;
};

/**
 * A scanning station in the tab bar (Check in / Scan, Check out, Verify). The camera only
 * runs while the tab is focused; results stay on screen when switching tabs.
 */
export function ScanTabScreen({ mode, title, subtitle }: ScanTabScreenProps) {
  const isFocused = useIsFocused();

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <ScreenHeader title={title} subtitle={subtitle} />
        <ScanFlow mode={mode} active={isFocused} bottomInset={BottomTabInset} />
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
});
