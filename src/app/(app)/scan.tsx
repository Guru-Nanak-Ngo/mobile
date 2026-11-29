import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { StartConsultationButton } from '@/components/consultation/start-consultation-button';
import { AlertBanner } from '@/components/scan/alert-banner';
import { CheckoutDonePanel, CheckoutPreviewPanel } from '@/components/scan/checkout-panels';
import { PairTagPanel } from '@/components/scan/pair-tag-panel';
import { PatientIdentityCard } from '@/components/scan/patient-identity-card';
import { ScanOutcome } from '@/components/scan/scan-outcome';
import { ScannerView } from '@/components/scan/scanner-view';
import { TodayAppointments } from '@/components/scan/today-appointments';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { TextField } from '@/components/ui/text-field';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useCan } from '@/hooks/use-can';
import { MaxScanAttempts, useTagScan, type FailureKind, type ScanMode } from '@/hooks/use-tag-scan';
import { useTheme } from '@/hooks/use-theme';

const FAILURE_TITLES: Record<FailureKind, string> = {
  not_registered: 'Tag not recognised',
  lost: 'Tag reported lost',
  retired: 'Tag retired',
  not_admitted: 'Patient not admitted',
  not_checkout_ready: "Can't check out with this card",
  rejected: 'Match rejected',
};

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

export default function ScanScreen() {
  const { mode: modeParam } = useLocalSearchParams<{ mode?: string }>();
  const mode = parseMode(modeParam);
  const isEmergency = mode === 'emergency';

  const theme = useTheme();
  const scan = useTagScan(mode);
  const { state } = scan;

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <View style={styles.headerTitle}>
            {isEmergency && <Icon name="emergency" size={22} color={theme.danger} />}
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

        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            {state.phase === 'scanning' || state.phase === 'verifying' ? (
              <ScanningPanel
                busy={state.phase === 'verifying'}
                isEmergency={isEmergency}
                isCheckout={mode === 'checkout'}
                failedAttempts={scan.failedAttempts}
                onSubmit={scan.submit}
              />
            ) : (
              <ResultPanel scan={scan} mode={mode} />
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ThemedView>
  );
}

type ScanningPanelProps = {
  busy: boolean;
  isEmergency: boolean;
  isCheckout: boolean;
  failedAttempts: number;
  onSubmit: (code: string, fromCamera?: boolean) => void;
};

function ScanningPanel({ busy, isEmergency, isCheckout, failedAttempts, onSubmit }: ScanningPanelProps) {
  const theme = useTheme();
  const [manualOpen, setManualOpen] = useState(false);
  const [manualCode, setManualCode] = useState('');

  return (
    <>
      <ScannerView
        onScan={(data) => onSubmit(data, true)}
        busy={busy}
        accentColor={isEmergency ? theme.danger : theme.tint}
      />

      <View style={styles.instructions}>
        <ThemedText type="smallBold" style={styles.centerText}>
          {isEmergency
            ? "Scan the patient's wristband, or a new one to pair"
            : isCheckout
              ? "Scan the patient's card to check them out"
              : "Hold the patient's wristband QR code inside the frame"}
        </ThemedText>
        {failedAttempts > 0 ? (
          <ThemedText type="small" themeColor="danger" style={styles.centerText}>
            Attempt {failedAttempts + 1} of {MaxScanAttempts}
          </ThemedText>
        ) : (
          <ThemedText type="small" themeColor="textSecondary" style={styles.centerText}>
            The tag is checked automatically once it&apos;s in focus.
          </ThemedText>
        )}
      </View>

      {manualOpen ? (
        <View style={styles.manual}>
          <TextField
            label="Tag code"
            value={manualCode}
            onChangeText={setManualCode}
            placeholder="GNH-TAG-000123"
            autoCapitalize="characters"
            autoCorrect={false}
            autoFocus
            returnKeyType="go"
            editable={!busy}
            onSubmitEditing={() => onSubmit(manualCode)}
          />
          <Button
            title="Check code"
            onPress={() => onSubmit(manualCode)}
            loading={busy}
            disabled={!manualCode.trim()}
          />
        </View>
      ) : (
        <Button
          title="Type the code instead"
          variant="secondary"
          onPress={() => setManualOpen(true)}
          disabled={busy}
        />
      )}
    </>
  );
}

function ResultPanel({ scan, mode }: { scan: ReturnType<typeof useTagScan>; mode: ScanMode }) {
  const { state } = scan;
  const canPair = useCan('tags.assign');
  const canCheckIn = useCan('appointments.check_in');
  const canTakeNotes = useCan('consultations.conduct');

  switch (state.phase) {
    case 'identified': {
      const { patient, visit, tag, appointments_today, alerts } = state.result;
      return (
        <ScanOutcome
          tone="success"
          icon="success"
          title="Patient identified"
          message="Confirm full name and date of birth with the patient."
          details={
            <>
              {state.notice && <AlertBanner level="success" message={state.notice} />}
              {state.error && <AlertBanner level="danger" message={state.error} />}
              {alerts.map((alert) => (
                <AlertBanner key={alert.message} level={alert.level} message={alert.message} />
              ))}
              <PatientIdentityCard patient={patient} visit={visit} tagCode={tag.code} token={scan.token} />
              <TodayAppointments
                appointments={appointments_today}
                checkingInId={state.checkingInId}
                canCheckIn={canCheckIn}
                onCheckIn={scan.checkIn}
              />
            </>
          }>
          {canTakeNotes && <StartConsultationButton appointments={appointments_today} />}
          <Button
            title="Scan next patient"
            variant={canTakeNotes ? 'secondary' : 'primary'}
            onPress={scan.reset}
            disabled={state.checkingInId !== null}
          />
          <Button
            title="Not this patient"
            variant="secondary"
            onPress={scan.rejectMatch}
            disabled={state.checkingInId !== null}
          />
        </ScanOutcome>
      );
    }

    case 'lab-verified': {
      const { patient, tag } = state.result;
      return (
        <ScanOutcome
          tone="success"
          icon="success"
          title="Patient verified"
          message="This wristband belongs to an admitted patient. Confirm full name and date of birth with them."
          details={<PatientIdentityCard patient={patient} tagCode={tag.code} token={scan.token} />}>
          <Button title="Scan next patient" onPress={scan.reset} />
          <Button title="Not this patient" variant="secondary" onPress={scan.rejectMatch} />
        </ScanOutcome>
      );
    }

    case 'checkout-preview':
      return (
        <CheckoutPreviewPanel
          preview={state.preview}
          confirming={state.confirming}
          refreshing={state.refreshing}
          error={state.error}
          onConfirm={scan.confirmCheckout}
          onRefresh={scan.refreshCheckout}
          onReject={scan.rejectMatch}
          onCancel={close}
        />
      );

    case 'checked-out':
      return (
        <CheckoutDonePanel
          result={state.result}
          patientName={state.patientName}
          onNext={scan.reset}
          onDone={close}
        />
      );

    case 'unpaired':
      return (
        <ScanOutcome
          tone="neutral"
          icon="link"
          title="Tag isn't paired"
          message={`${state.result.tag.code} is registered but not linked to anyone yet.`}
          details={
            <ThemedText type="small" themeColor="textSecondary" style={styles.centerText}>
              {canPair
                ? 'Pair it to the patient to identify them by this tag from now on.'
                : "You don't have permission to pair tags. Ask a receptionist or nurse."}
            </ThemedText>
          }>
          {canPair && (
            <Button
              title="Pair to a patient"
              variant={mode === 'emergency' ? 'danger' : 'primary'}
              onPress={scan.startPairing}
            />
          )}
          <Button title="Scan again" variant="secondary" onPress={scan.backToCamera} />
        </ScanOutcome>
      );

    case 'pairing':
      return (
        <PairTagPanel
          tagCode={state.result.tag.code}
          mode={mode}
          token={scan.token}
          onPair={scan.pair}
          onCancel={scan.cancelPairing}
        />
      );

    case 'invalid':
      return (
        <ScanOutcome
          tone="danger"
          icon="invalid"
          title={FAILURE_TITLES[state.kind]}
          message={state.message}
          details={
            <ThemedText type="smallBold" themeColor="danger" style={styles.centerText}>
              {state.attemptsLeft === 1 ? '1 attempt left' : `${state.attemptsLeft} attempts left`}
            </ThemedText>
          }>
          <Button title="Scan again" onPress={scan.backToCamera} />
          <Button title="Cancel" variant="secondary" onPress={close} />
        </ScanOutcome>
      );

    case 'locked':
      return (
        <ScanOutcome
          tone="warning"
          icon="locked"
          title="Couldn't verify this patient"
          message={`${MaxScanAttempts} scans failed. Last result: ${state.message}`}
          details={
            <ThemedView type="warningBackground" style={styles.guidance}>
              <ThemedText type="smallBold" themeColor="warning">
                What to do next
              </ThemedText>
              <ThemedText type="small">
                Check the patient&apos;s ID document, then find them at the front-desk system. If the
                wristband is damaged, lost or belongs to someone else, release it and pair a new one.
              </ThemedText>
            </ThemedView>
          }>
          <Button title="Close" variant="secondary" onPress={close} />
        </ScanOutcome>
      );

    case 'error':
      return (
        <ScanOutcome tone="neutral" icon="offline" title="Couldn't check the tag" message={state.message}>
          <ThemedText type="small" themeColor="textSecondary" style={styles.centerText}>
            This didn&apos;t count as a failed attempt.
          </ThemedText>
          <Button title="Try again" onPress={scan.backToCamera} />
          <Button title="Cancel" variant="secondary" onPress={close} />
        </ScanOutcome>
      );

    default:
      return null;
  }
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
  flex: {
    flex: 1,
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
    gap: Spacing.four,
  },
  instructions: {
    gap: Spacing.one,
  },
  centerText: {
    textAlign: 'center',
  },
  manual: {
    gap: Spacing.three,
  },
  guidance: {
    padding: Spacing.four,
    borderRadius: Spacing.four,
    gap: Spacing.one,
  },
});
