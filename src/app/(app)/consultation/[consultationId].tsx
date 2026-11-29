import { useKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LiveTranscript } from '@/components/consultation/live-transcript';
import { NotesView } from '@/components/consultation/notes-view';
import { PatientBanner } from '@/components/consultation/patient-banner';
import { RecordingStatus } from '@/components/consultation/recording-status';
import { AlertBanner } from '@/components/scan/alert-banner';
import { ScanOutcome } from '@/components/scan/scan-outcome';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useConsultationSession } from '@/hooks/use-consultation-session';
import { useTheme } from '@/hooks/use-theme';
import { ConsultationLanguages, type ConsultationLanguage } from '@/lib/consultations-api';
import { formatTime } from '@/lib/format';

type Session = ReturnType<typeof useConsultationSession>;

function close() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

function KeepAwake() {
  useKeepAwake('consultation-recording');
  return null;
}

export default function ConsultationScreen() {
  const { consultationId } = useLocalSearchParams<{ consultationId: string }>();
  const theme = useTheme();
  const session = useConsultationSession(consultationId);
  const { consultation, micOn, unsent } = session;

  const [leaving, setLeaving] = useState(false);
  const blockLeaving = !leaving && (micOn || unsent > 0);

  usePreventRemove(blockLeaving, ({ repeat }) => {
    const leave = () => {
      setLeaving(true);
      void session.abandon().then(repeat);
    };
    const message = micOn
      ? 'The microphone is still recording. Pause or stop the consultation first, or leave and lose audio that has not been uploaded. You can rejoin from "Take notes".'
      : `${unsent} audio chunk(s) have not uploaded yet. Leaving loses that part of the conversation.`;

    if (Platform.OS === 'web') {
      if (window.confirm(`${message}\n\nLeave anyway?`)) leave();
      return;
    }
    Alert.alert('Leave the consultation?', message, [
      { text: 'Stay', style: 'cancel' },
      { text: 'Leave anyway', style: 'destructive', onPress: leave },
    ]);
  });

  return (
    <ThemedView style={styles.container}>
      {micOn && <KeepAwake />}
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <View style={styles.headerTitle}>
            <Icon name="mic" size={22} color={theme.tint} />
            <ThemedText type="smallBold" style={styles.headerText}>
              Take notes
            </ThemedText>
          </View>
          <Pressable
            onPress={close}
            accessibilityRole="button"
            accessibilityLabel="Close"
            hitSlop={Spacing.two}
            style={[styles.closeButton, { backgroundColor: theme.backgroundElement }]}>
            <Icon name="close" size={20} color={theme.text} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.content}>
          {session.loadError ? (
            <ScanOutcome tone="neutral" icon="offline" title="Can't open the consultation" message={session.loadError}>
              <Button title="Close" variant="secondary" onPress={close} />
            </ScanOutcome>
          ) : !consultation ? (
            <ActivityIndicator color={theme.textSecondary} />
          ) : !session.isSupported ? (
            <ScanOutcome
              tone="warning"
              icon="warning"
              title="Recording isn't available here"
              message="Consultation recording needs the mobile app on Android or iOS.">
              <Button title="Close" variant="secondary" onPress={close} />
            </ScanOutcome>
          ) : (
            <>
              <PatientBanner consultation={consultation} />
              {session.actionError && <AlertBanner level="danger" message={session.actionError} />}
              {session.notice && <AlertBanner level="info" message={session.notice} />}
              <StatusPanel session={session} />
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

function StatusPanel({ session }: { session: Session }) {
  const consultation = session.consultation;
  if (!consultation) return null;

  switch (consultation.status) {
    case 'awaiting_consent':
      return <ConsentPanel session={session} defaultLanguage={consultation.language ?? 'en-KE'} />;
    case 'recording':
    case 'paused':
      return <RecordingPanel session={session} />;
    case 'processing':
      return (
        <ScanOutcome
          tone="neutral"
          icon="info"
          title="Writing the notes…"
          message="The AI is drafting structured notes from the transcript, vitals and triage. This usually takes 10–60 seconds."
          details={<ActivityIndicator />}
        />
      );
    case 'draft_ready':
      return (
        <View style={styles.panel}>
          <AlertBanner level="info" message="Draft ready. Review, edit and sign it in the doctor's web app before it becomes part of the record." />
          {consultation.draft_notes && <NotesView notes={consultation.draft_notes} />}
          <Button title="Done" onPress={close} />
        </View>
      );
    case 'failed':
      return (
        <View style={styles.panel}>
          <AlertBanner level="danger" message={consultation.ai.error ?? 'The AI draft could not be generated.'} />
          {consultation.draft_notes && <NotesView notes={consultation.draft_notes} />}
          <Button title="Try the draft again" onPress={session.regenerate} loading={session.busy === 'draft'} />
          <Button title="Close" variant="secondary" onPress={close} />
        </View>
      );
    case 'signed':
      return (
        <View style={styles.panel}>
          <AlertBanner
            level="success"
            message={`Signed${consultation.signed?.by ? ` by ${consultation.signed.by}` : ''}${consultation.signed ? ` at ${formatTime(consultation.signed.at)}` : ''}.`}
          />
          {consultation.final_notes && <NotesView notes={consultation.final_notes} />}
          <Button title="Done" onPress={close} />
        </View>
      );
    case 'cancelled':
      return (
        <ScanOutcome tone="neutral" icon="info" title="Consultation cancelled" message="The appointment was cancelled.">
          <Button title="Close" variant="secondary" onPress={close} />
        </ScanOutcome>
      );
  }
}

function ConsentPanel({ session, defaultLanguage }: { session: Session; defaultLanguage: ConsultationLanguage }) {
  const theme = useTheme();
  const [language, setLanguage] = useState<ConsultationLanguage>(defaultLanguage);
  const [consented, setConsented] = useState(false);
  const busy = session.busy === 'consent' || session.busy === 'mic';

  return (
    <View style={styles.panel}>
      <ThemedText type="subtitle" style={styles.title}>
        Has the patient agreed to this consultation being recorded?
      </ThemedText>

      <View style={styles.field}>
        <ThemedText type="smallBold">Language of the conversation</ThemedText>
        <View style={styles.segmented}>
          {ConsultationLanguages.map((option) => {
            const selected = option.value === language;
            return (
              <Pressable
                key={option.value}
                onPress={() => setLanguage(option.value)}
                disabled={busy}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                style={[styles.segment, { backgroundColor: selected ? theme.tint : theme.backgroundElement }]}>
                <ThemedText type="smallBold" style={{ color: selected ? theme.onTint : theme.text }}>
                  {option.label}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>
      </View>

      <Pressable
        onPress={() => setConsented((value) => !value)}
        disabled={busy}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: consented }}
        style={[styles.consent, { backgroundColor: theme.backgroundElement }]}>
        <Icon
          name={consented ? 'checkboxOn' : 'checkboxOff'}
          size={24}
          color={consented ? theme.tint : theme.textSecondary}
        />
        <ThemedText type="small" style={styles.flex}>
          The patient was told the conversation will be recorded and transcribed for their notes, and agreed.
        </ThemedText>
      </Pressable>

      <ThemedText type="small" themeColor="textSecondary">
        Audio is sent to the hospital server in ~10 second pieces, transcribed, then deleted. It is never stored.
        Keep the app open on this screen while recording.
      </ThemedText>

      <Button
        title="Start recording"
        onPress={() => session.consent(language)}
        loading={busy}
        disabled={!consented}
      />
    </View>
  );
}

function RecordingPanel({ session }: { session: Session }) {
  const consultation = session.consultation;
  const { busy, micOn, uploads } = session;
  const isPaused = consultation?.status === 'paused';
  const anyBusy = busy !== null;

  const label = micOn
    ? 'Recording'
    : busy === 'pause'
      ? 'Pausing…'
      : busy === 'stop'
        ? 'Uploading the last audio…'
        : isPaused
          ? 'Paused'
          : 'Microphone off';

  const uploadParts = [`${uploads.sent} uploaded`];
  if (uploads.pending > 0) uploadParts.push(`${uploads.pending} waiting`);
  if (uploads.rejected > 0) uploadParts.push(`${uploads.rejected} refused`);

  return (
    <View style={styles.panel}>
      <RecordingStatus label={label} live={micOn} level={session.level} timing={session.timing} />

      <LiveTranscript lines={session.lines} />

      <View style={styles.uploads}>
        <ThemedText type="small" themeColor="textSecondary">
          Audio chunks: {uploadParts.join(' · ')}
        </ThemedText>
        {uploads.lastError && (uploads.pending > 0 || uploads.rejected > 0) && (
          <AlertBanner level="warning" message={uploads.lastError} />
        )}
        {uploads.rejected > 0 && !isPaused && (
          <Button title="Retry refused chunks" variant="secondary" onPress={session.retryUploads} disabled={anyBusy} />
        )}
      </View>

      <ThemedView style={styles.actions}>
        {isPaused ? (
          <Button title="Resume" onPress={session.resume} loading={busy === 'resume' || busy === 'mic'} disabled={anyBusy} />
        ) : micOn ? (
          <Button title="Pause" variant="secondary" onPress={session.pause} loading={busy === 'pause'} disabled={anyBusy} />
        ) : (
          <Button title="Start microphone" onPress={session.startMic} loading={busy === 'mic'} disabled={anyBusy} />
        )}

        {session.stopBlocked ? (
          <>
            <Button title="Retry uploads" onPress={session.retryUploads} disabled={anyBusy} />
            <Button title="Stop anyway" variant="danger" onPress={session.forceStop} loading={busy === 'stop'} disabled={anyBusy} />
          </>
        ) : (
          <Button title="Stop and write notes" variant="danger" onPress={session.stop} loading={busy === 'stop'} disabled={anyBusy} />
        )}
      </ThemedView>
    </View>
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
  content: {
    padding: Spacing.four,
    paddingTop: Spacing.two,
    gap: Spacing.three,
  },
  panel: {
    gap: Spacing.three,
  },
  title: {
    fontSize: 22,
    lineHeight: 28,
  },
  field: {
    gap: Spacing.two,
  },
  segmented: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  segment: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: Spacing.three,
    borderRadius: Spacing.three,
  },
  consent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Spacing.three,
  },
  flex: {
    flex: 1,
  },
  uploads: {
    gap: Spacing.two,
  },
  actions: {
    gap: Spacing.two,
  },
});
