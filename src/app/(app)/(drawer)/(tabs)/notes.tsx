import { router, useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PatientBanner } from '@/components/consultation/patient-banner';
import { ScreenHeader } from '@/components/navigation/screen-header';
import { AlertBanner } from '@/components/scan/alert-banner';
import { ScanOutcome } from '@/components/scan/scan-outcome';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useSession } from '@/context/session';
import { useTheme } from '@/hooks/use-theme';
import { ApiError } from '@/lib/api-client';
import { getActiveConsultation, type Consultation, type ConsultationStatus } from '@/lib/consultations-api';
import { formatTime } from '@/lib/format';

const POLL_MS = 5_000;

const STATUS_LABELS: Record<ConsultationStatus, string> = {
  awaiting_consent: 'Waiting for patient consent',
  recording: 'Recording',
  paused: 'Paused',
  processing: 'AI is writing the notes',
  draft_ready: 'Draft notes ready to review',
  failed: 'Draft failed, retry needed',
  signed: 'Signed',
  cancelled: 'Cancelled',
};

type ActiveState =
  | { status: 'loading' }
  | { status: 'none' }
  | { status: 'found'; consultation: Consultation }
  | { status: 'error'; message: string };

/** Doctor "Record": the current consultation and the way into recording it. */
export default function RecordTab() {
  const theme = useTheme();
  const isFocused = useIsFocused();
  const { session } = useSession();
  const token = session.status === 'signed-in' ? session.token : null;
  const [state, setState] = useState<ActiveState>({ status: 'loading' });

  // Poll for the doctor's current consultation while this tab is on screen.
  useEffect(() => {
    if (!isFocused || !token) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    async function check() {
      try {
        const consultation = await getActiveConsultation(token as string);
        if (!stopped) setState({ status: 'found', consultation });
      } catch (error) {
        if (stopped) return;
        if (error instanceof ApiError && error.status === 404) setState({ status: 'none' });
        else setState({ status: 'error', message: error instanceof ApiError ? error.message : 'Could not reach the server.' });
      }
      if (!stopped) timer = setTimeout(check, POLL_MS);
    }

    void check();
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
    };
  }, [isFocused, token]);

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <ScreenHeader title="Record consultation" subtitle="The server transcribes and drafts the notes" />
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: Spacing.four + BottomTabInset }]}>
          {state.status === 'loading' && <ActivityIndicator color={theme.textSecondary} />}

          {state.status === 'error' && <AlertBanner level="warning" message={state.message} />}

          {state.status === 'found' && (
            <View style={styles.panel}>
              <ThemedText type="smallBold" themeColor="textSecondary">
                Current consultation
              </ThemedText>
              <PatientBanner consultation={state.consultation} />
              <ThemedText type="small" themeColor="textSecondary">
                {STATUS_LABELS[state.consultation.status]} · started {formatTime(state.consultation.started_at)}
              </ThemedText>
              <Button
                title={
                  state.consultation.status === 'awaiting_consent'
                    ? 'Get consent and start recording'
                    : state.consultation.status === 'recording' || state.consultation.status === 'paused'
                      ? 'Open recording'
                      : 'View notes'
                }
                variant={state.consultation.status === 'awaiting_consent' ? 'danger' : 'primary'}
                onPress={() =>
                  router.push({
                    pathname: '/consultation/[consultationId]',
                    params: { consultationId: state.consultation.id },
                  })
                }
              />
            </View>
          )}

          {(state.status === 'none' || state.status === 'error') && (
            <ScanOutcome
              tone="neutral"
              icon="mic"
              title="No consultation in progress"
              message="Scan the patient's wristband and tap Start consultation, or start it from the web doctor queue. It will appear here automatically.">
              <Button title="Scan patient" onPress={() => router.navigate('/identify')} />
            </ScanOutcome>
          )}
        </ScrollView>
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
  content: {
    padding: Spacing.four,
    paddingTop: Spacing.two,
    gap: Spacing.four,
  },
  panel: {
    gap: Spacing.three,
  },
});
