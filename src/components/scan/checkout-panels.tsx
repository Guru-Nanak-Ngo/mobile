import { StyleSheet, View } from 'react-native';

import { AlertBanner } from '@/components/scan/alert-banner';
import { ScanOutcome } from '@/components/scan/scan-outcome';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { Spacing } from '@/constants/theme';
import type { CheckoutPreview, CheckoutResult } from '@/lib/checkout-api';
import { capitalize, formatDate, formatTime } from '@/lib/format';

type PreviewProps = {
  preview: CheckoutPreview;
  confirming: boolean;
  refreshing: boolean;
  error: string | null;
  onConfirm: () => void;
  onRefresh: () => void;
  onReject: () => void;
  onCancel: () => void;
};

/** Step 1 of reception checkout: who this is and what's still open. */
export function CheckoutPreviewPanel({
  preview,
  confirming,
  refreshing,
  error,
  onConfirm,
  onRefresh,
  onReject,
  onCancel,
}: PreviewProps) {
  const { patient, visit, cards, blockers, warnings, can_checkout } = preview;
  const busy = confirming || refreshing;
  const identity = [
    patient.gender ? capitalize(patient.gender) : null,
    patient.age !== null ? `${patient.age} yrs` : null,
    patient.patient_no,
    patient.phone ? `•••• ${patient.phone.slice(-4)}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <ScanOutcome
      tone={can_checkout ? 'success' : 'danger'}
      icon={can_checkout ? 'checkout' : 'warning'}
      title={can_checkout ? 'Ready to check out' : 'Cannot check out yet'}
      message="Confirm the patient's name before checking them out."
      details={
        <>
          {error && <AlertBanner level="danger" message={error} />}

          <ThemedView type="backgroundElement" style={styles.card}>
            <ThemedText type="smallBold" style={styles.name}>
              {patient.full_name}
            </ThemedText>
            {identity ? (
              <ThemedText type="small" themeColor="textSecondary">
                {identity}
              </ThemedText>
            ) : null}
            <ThemedText type="small" themeColor="textSecondary">
              {capitalize(visit.type)} visit {visit.visit_no}
              {visit.location ? ` · ${visit.location}` : ''} · since {formatTime(visit.opened_at)},{' '}
              {formatDate(visit.opened_at)}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              Card{cards.length === 1 ? '' : 's'}: {cards.map((card) => card.code).join(', ')}
            </ThemedText>
          </ThemedView>

          {blockers.map((blocker) => (
            <AlertBanner key={`${blocker.code}-${blocker.message}`} level="danger" message={blocker.message} />
          ))}
          {blockers.length > 0 && (
            <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
              Settle this at the billing desk, then tap Check again.
            </ThemedText>
          )}

          {warnings.length > 0 && (
            <View style={styles.list}>
              <ThemedText type="smallBold">Let the patient know</ThemedText>
              {warnings.map((warning) => (
                <AlertBanner key={`${warning.code}-${warning.message}`} level="warning" message={warning.message} />
              ))}
            </View>
          )}
        </>
      }>
      {can_checkout ? (
        <Button title="Check out and free the card" onPress={onConfirm} loading={confirming} disabled={busy} />
      ) : (
        <Button title="Check again" onPress={onRefresh} loading={refreshing} disabled={busy} />
      )}
      <Button title="Not this patient" variant="secondary" onPress={onReject} disabled={busy} />
      <Button title="Cancel" variant="secondary" onPress={onCancel} disabled={busy} />
    </ScanOutcome>
  );
}

type DoneProps = {
  result: CheckoutResult;
  patientName: string;
  onNext: () => void;
  /** Omit when there's nowhere to go back to (e.g. in a tab). */
  onDone?: () => void;
};

/** Step 2: checked out; the card is free to go back in the card box. */
export function CheckoutDonePanel({ result, patientName, onNext, onDone }: DoneProps) {
  const cards = result.released_cards.map((card) => card.code);

  return (
    <ScanOutcome
      tone="success"
      icon="success"
      title="Checked out"
      message={`${patientName} has been checked out${result.visit.closed_at ? ` at ${formatTime(result.visit.closed_at)}` : ''}.`}
      details={
        <>
          {cards.length > 0 && (
            <ThemedView type="successBackground" style={styles.card}>
              <ThemedText type="smallBold" themeColor="success">
                Return card{cards.length === 1 ? '' : 's'} to the card box
              </ThemedText>
              <ThemedText type="subtitle" themeColor="success" style={styles.cardCode}>
                {cards.join(', ')}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                Unpaired and ready for the next patient.
              </ThemedText>
            </ThemedView>
          )}
          {result.warnings.map((warning) => (
            <AlertBanner key={`${warning.code}-${warning.message}`} level="warning" message={warning.message} />
          ))}
        </>
      }>
      <Button title="Check out next patient" onPress={onNext} />
      {onDone && <Button title="Done" variant="secondary" onPress={onDone} />}
    </ScanOutcome>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.one,
  },
  name: {
    fontSize: 20,
    lineHeight: 26,
  },
  cardCode: {
    fontSize: 24,
    lineHeight: 30,
  },
  list: {
    gap: Spacing.two,
  },
  center: {
    textAlign: 'center',
  },
});
