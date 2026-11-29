import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScanOutcome } from '@/components/scan/scan-outcome';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useSession } from '@/context/session';
import { useTheme } from '@/hooks/use-theme';
import { ApiError } from '@/lib/api-client';
import { getActiveConsultation } from '@/lib/consultations-api';

const POLL_MS = 3_000;

function close() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

/** "Join": waits for the doctor's current consultation (started here or from the web queue). */
export default function ActiveConsultationScreen() {
  const theme = useTheme();
  const { session } = useSession();
  const token = session.status === 'signed-in' ? session.token : null;
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    async function check() {
      try {
        const consultation = await getActiveConsultation(token as string);
        if (stopped) return;
        router.replace({
          pathname: '/consultation/[consultationId]',
          params: { consultationId: consultation.id },
        });
      } catch (err) {
        if (stopped) return;
        if (err instanceof ApiError && err.status === 404) {
          setError(null);
        } else {
          setError(err instanceof ApiError ? err.message : 'Could not reach the server.');
        }
        timer = setTimeout(check, POLL_MS);
      }
    }

    void check();
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
    };
  }, [token]);

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <ThemedText type="smallBold" style={styles.headerText}>
            Take notes
          </ThemedText>
          <Pressable
            onPress={close}
            accessibilityRole="button"
            accessibilityLabel="Close"
            hitSlop={Spacing.two}
            style={[styles.closeButton, { backgroundColor: theme.backgroundElement }]}>
            <Icon name="close" size={20} color={theme.text} />
          </Pressable>
        </View>
        <View style={styles.content}>
          <ScanOutcome
            tone="neutral"
            icon="mic"
            title="Waiting for a consultation"
            message={
              error ??
              'Start the consultation from the doctor queue, or scan the patient’s wristband. This screen opens it automatically.'
            }
            details={<ActivityIndicator color={theme.textSecondary} />}>
            <Button
              title="Scan patient instead"
              variant="secondary"
              onPress={() => router.replace({ pathname: '/scan', params: { mode: 'standard' } })}
            />
          </ScanOutcome>
        </View>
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
  content: {
    flex: 1,
    justifyContent: 'center',
    padding: Spacing.four,
  },
});
