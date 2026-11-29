import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type RecordingStatusProps = {
  label: string;
  live: boolean;
  /** Microphone level, 0…1. */
  level: number;
  timing: { accumulatedMs: number; since: number | null };
};

function formatElapsed(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function RecordingStatus({ label, live, level, timing }: RecordingStatusProps) {
  const theme = useTheme();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (timing.since === null) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [timing.since]);

  const elapsed = timing.accumulatedMs + (timing.since !== null ? Math.max(0, now - timing.since) : 0);

  return (
    <ThemedView type="backgroundElement" style={styles.container}>
      <View style={styles.row}>
        <View style={[styles.dot, { backgroundColor: live ? theme.danger : theme.textSecondary }]} />
        <ThemedText type="smallBold" style={styles.label}>
          {label}
        </ThemedText>
        <ThemedText type="code" style={styles.timer}>
          {formatElapsed(elapsed)}
        </ThemedText>
      </View>
      <View style={[styles.meterTrack, { backgroundColor: theme.backgroundSelected }]}>
        <View
          style={[
            styles.meterFill,
            { backgroundColor: theme.danger, width: `${Math.round((live ? level : 0) * 100)}%` },
          ]}
        />
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  label: {
    flex: 1,
    fontSize: 16,
  },
  timer: {
    fontSize: 16,
  },
  meterTrack: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  meterFill: {
    height: '100%',
    borderRadius: 3,
  },
});
