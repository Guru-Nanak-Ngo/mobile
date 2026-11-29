import * as Haptics from 'expo-haptics';
import { useRef, useState } from 'react';
import { Platform } from 'react-native';

import { useSession } from '@/context/session';
import { checkInAppointment } from '@/lib/appointments-api';
import { ApiError } from '@/lib/api-client';
import {
  confirmCheckout,
  previewCheckout,
  type CheckoutPreview,
  type CheckoutResult,
} from '@/lib/checkout-api';
import { labScan, type LabScanResult } from '@/lib/lab-api';
import type { Patient } from '@/lib/patients-api';
import { pairTag, scanTag, type TagScanResult } from '@/lib/tags-api';
import { openVisit } from '@/lib/visits-api';

/** Failed (invalid) scans allowed before the flow locks and staff must escalate. */
export const MaxScanAttempts = 3;

/** After going back to the camera, ignore the previous code briefly so the same tag isn't re-read instantly. */
const RESCAN_COOLDOWN_MS = 2500;

/**
 * `standard`: pairing opens an outpatient visit if the patient has none.
 * `emergency`: pairing opens (or reuses) an emergency visit first.
 * `lab`: lab technicians only confirm the wristband belongs to an admitted patient (POST /lab/scan).
 * `checkout`: reception scans the card to check the patient out, which frees the card for reuse.
 */
export type ScanMode = 'standard' | 'emergency' | 'lab' | 'checkout';

export type IdentifiedResult = TagScanResult & { patient: NonNullable<TagScanResult['patient']> };

export type LabVerifiedResult = LabScanResult & { patient: NonNullable<LabScanResult['patient']> };

export type FailureKind =
  | 'not_registered'
  | 'lost'
  | 'retired'
  | 'not_admitted'
  | 'not_checkout_ready'
  | 'rejected';

export type ScanState =
  | { phase: 'scanning' }
  | { phase: 'verifying'; code: string }
  | {
      phase: 'identified';
      result: IdentifiedResult;
      checkingInId: string | null;
      notice: string | null;
      error: string | null;
    }
  | { phase: 'lab-verified'; result: LabVerifiedResult }
  | {
      phase: 'checkout-preview';
      /** The scanned value; re-sent with confirm=true so the server re-checks the same card. */
      value: string;
      preview: CheckoutPreview;
      confirming: boolean;
      refreshing: boolean;
      error: string | null;
    }
  | { phase: 'checked-out'; result: CheckoutResult; patientName: string }
  | { phase: 'unpaired'; result: TagScanResult }
  | { phase: 'pairing'; result: TagScanResult }
  | { phase: 'invalid'; kind: FailureKind; message: string; attemptsLeft: number }
  | { phase: 'locked'; message: string }
  | { phase: 'error'; message: string };

function feedback(type: Haptics.NotificationFeedbackType) {
  if (Platform.OS === 'web') return;
  Haptics.notificationAsync(type).catch(() => {});
}

function errorMessage(error: unknown, fallback: string) {
  return error instanceof ApiError ? error.message : fallback;
}

function isIdentified(result: TagScanResult): result is IdentifiedResult {
  return result.patient !== null;
}

export function useTagScan(mode: ScanMode) {
  const { session } = useSession();
  const token = session.status === 'signed-in' ? session.token : null;

  const [state, setState] = useState<ScanState>({ phase: 'scanning' });
  const [failedAttempts, setFailedAttempts] = useState(0);

  // Refs, not state: camera callbacks can fire several times before a re-render.
  const busy = useRef(false);
  const lastCode = useRef<string | null>(null);
  const ignoreUntil = useRef(0);

  function registerFailure(kind: FailureKind, message: string) {
    const attempts = failedAttempts + 1;
    setFailedAttempts(attempts);
    feedback(Haptics.NotificationFeedbackType.Error);
    setState(
      attempts >= MaxScanAttempts
        ? { phase: 'locked', message }
        : { phase: 'invalid', kind, message, attemptsLeft: MaxScanAttempts - attempts },
    );
  }

  function showResult(result: TagScanResult, notice: string | null = null) {
    const { status } = result.tag;
    if (status === 'lost' || status === 'retired') {
      const alert = result.alerts.find((item) => item.level === 'danger');
      registerFailure(status, alert?.message ?? `This tag is ${status} and should not be in use.`);
      return;
    }

    feedback(Haptics.NotificationFeedbackType.Success);
    setState(
      isIdentified(result)
        ? { phase: 'identified', result, checkingInId: null, notice, error: null }
        : { phase: 'unpaired', result },
    );
  }

  /** Lab: only a wristband paired to a patient (i.e. admitted, with an active visit) verifies them. */
  function showLabResult(result: LabScanResult) {
    const { status } = result.tag;
    const danger = result.alerts.find((item) => item.level === 'danger')?.message;

    if (status === 'lost' || status === 'retired') {
      registerFailure(status, danger ?? `This wristband is ${status} and should not be in use.`);
    } else if (!result.patient) {
      registerFailure(
        'not_admitted',
        danger ?? 'This wristband is not paired to any patient, so they are not admitted on it. Confirm identity verbally.',
      );
    } else {
      feedback(Haptics.NotificationFeedbackType.Success);
      setState({ phase: 'lab-verified', result: { ...result, patient: result.patient } });
    }
  }

  function showCheckoutPreview(value: string, preview: CheckoutPreview) {
    feedback(
      preview.can_checkout
        ? Haptics.NotificationFeedbackType.Success
        : Haptics.NotificationFeedbackType.Warning,
    );
    setState({ phase: 'checkout-preview', value, preview, confirming: false, refreshing: false, error: null });
  }

  /** Re-run the preview, e.g. after the bill was paid at the billing desk. */
  async function refreshCheckout() {
    if (state.phase !== 'checkout-preview' || state.refreshing || state.confirming || !token) return;
    const current = state;
    setState({ ...current, refreshing: true, error: null });
    try {
      const preview = await previewCheckout(current.value, token);
      setState({ ...current, preview, refreshing: false, error: null });
    } catch (error) {
      setState({ ...current, refreshing: false, error: errorMessage(error, 'Could not check again.') });
    }
  }

  /** Check the visit out; the server unpairs every card on it so they can be reused. */
  async function confirmCheckoutScan() {
    if (state.phase !== 'checkout-preview' || state.confirming || !token) return;
    const current = state;
    setState({ ...current, confirming: true, error: null });
    try {
      const result = await confirmCheckout(current.value, token);
      feedback(Haptics.NotificationFeedbackType.Success);
      setState({ phase: 'checked-out', result, patientName: current.preview.patient.full_name });
    } catch (error) {
      // The server re-checks live data (e.g. a bill added since the preview), so refresh it.
      const message = errorMessage(error, 'Could not check the patient out.');
      try {
        const preview = await previewCheckout(current.value, token);
        setState({ ...current, preview, confirming: false, error: message });
      } catch {
        setState({ ...current, confirming: false, error: message });
      }
    }
  }

  async function submit(rawCode: string, fromCamera = false) {
    const code = rawCode.trim();
    if (!code || !token || busy.current || state.phase !== 'scanning') return;
    if (fromCamera && code === lastCode.current && Date.now() < ignoreUntil.current) return;

    busy.current = true;
    lastCode.current = code;
    setState({ phase: 'verifying', code });

    try {
      if (mode === 'lab') showLabResult(await labScan(code, token));
      else if (mode === 'checkout') showCheckoutPreview(code, await previewCheckout(code, token));
      else showResult(await scanTag(code, token));
    } catch (error) {
      if (mode === 'checkout' && error instanceof ApiError && error.status === 422) {
        // Blank card, already checked out, or lost/retired card.
        registerFailure('not_checkout_ready', error.message);
      } else if (error instanceof ApiError && (error.status === 404 || error.status === 422)) {
        registerFailure('not_registered', error.message);
      } else {
        // Network/server/permission problems aren't the tag's fault, so they don't use up an attempt.
        setState({ phase: 'error', message: errorMessage(error, 'Something went wrong while checking the tag.') });
      }
    } finally {
      busy.current = false;
    }
  }

  function backToCamera() {
    ignoreUntil.current = Date.now() + RESCAN_COOLDOWN_MS;
    setState({ phase: 'scanning' });
  }

  /** Staff say the identified patient isn't the person in front of them. Counts as a failed attempt. */
  function rejectMatch() {
    if (state.phase !== 'identified' && state.phase !== 'lab-verified' && state.phase !== 'checkout-preview') {
      return;
    }
    registerFailure(
      'rejected',
      "The tag's patient didn't match the person in front of you. Check the wristband belongs to them before scanning again.",
    );
  }

  function startPairing() {
    if (state.phase === 'unpaired') setState({ phase: 'pairing', result: state.result });
  }

  function cancelPairing() {
    if (state.phase === 'pairing') setState({ phase: 'unpaired', result: state.result });
  }

  /**
   * Pairs the scanned tag to `patient`, then re-scans it to show the identity card.
   * Throws ApiError so the picker can show the reason (e.g. 409 "already wears a tag").
   */
  async function pair(patient: Patient, replace = false) {
    if (state.phase !== 'pairing' || !token) return;
    const value = state.result.tag.code;

    if (mode === 'emergency') {
      const visit = await openVisit({ patient_id: patient.id, type: 'emergency' }, token);
      await pairTag({ value, visit_id: visit.id, replace }, token);
    } else {
      await pairTag({ value, patient_id: patient.id, open_visit: true, replace }, token);
    }

    const refreshed = await scanTag(value, token);
    showResult(refreshed, `Tag ${value} paired to ${patient.patient_no}.`);
  }

  async function checkIn(appointmentId: string) {
    if (state.phase !== 'identified' || state.checkingInId || !token) return;
    const current = state;
    setState({ ...current, checkingInId: appointmentId, notice: null, error: null });

    try {
      const updated = await checkInAppointment(appointmentId, token);
      feedback(Haptics.NotificationFeedbackType.Success);
      setState({
        ...current,
        result: {
          ...current.result,
          appointments_today: current.result.appointments_today.map((appointment) =>
            appointment.id === appointmentId
              ? { ...appointment, status: updated.status, queue_number: updated.queue_number }
              : appointment,
          ),
        },
        checkingInId: null,
        notice: updated.queue_number
          ? `${updated.reference} checked in. Queue number ${updated.queue_number}.`
          : `${updated.reference} checked in.`,
        error: null,
      });
    } catch (error) {
      setState({ ...current, checkingInId: null, error: errorMessage(error, 'Could not check in. Try again.') });
    }
  }

  /** Start fresh for the next patient (resets the attempt counter). */
  function reset() {
    setFailedAttempts(0);
    backToCamera();
  }

  return {
    state,
    failedAttempts,
    token,
    submit,
    backToCamera,
    rejectMatch,
    startPairing,
    cancelPairing,
    pair,
    checkIn,
    refreshCheckout,
    confirmCheckout: confirmCheckoutScan,
    reset,
  };
}
