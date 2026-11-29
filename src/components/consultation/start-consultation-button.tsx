import { router } from 'expo-router';
import { useState } from 'react';
import { View, StyleSheet } from 'react-native';

import { AlertBanner } from '@/components/scan/alert-banner';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/context/session';
import { ApiError } from '@/lib/api-client';
import { getAppointmentConsultation, startAppointment } from '@/lib/consultations-api';
import type { TodayAppointment } from '@/lib/tags-api';

/**
 * Shown to doctors on the scan success screen. Opens the consultation for the patient's
 * appointment today: an in-progress one is joined, a checked-in one is started first.
 */
export function StartConsultationButton({ appointments }: { appointments: TodayAppointment[] }) {
  const { session } = useSession();
  const token = session.status === 'signed-in' ? session.token : null;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const target =
    appointments.find((appointment) => appointment.status.value === 'in_progress') ??
    appointments.find((appointment) => appointment.status.value === 'checked_in');

  if (!target) {
    return (
      <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
        No checked-in appointment today, so a consultation can&apos;t be started for this patient yet.
      </ThemedText>
    );
  }

  const isInProgress = target.status.value === 'in_progress';

  async function open() {
    if (!token || !target) return;
    setLoading(true);
    setError(null);
    try {
      if (!isInProgress) await startAppointment(target.id, token);
      const consultation = await getAppointmentConsultation(target.id, token);
      router.push({ pathname: '/consultation/[consultationId]', params: { consultationId: consultation.id } });
      setLoading(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not open the consultation.');
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      {error && <AlertBanner level="danger" message={error} />}
      <Button
        title={isInProgress ? 'Open consultation' : 'Start consultation'}
        onPress={open}
        loading={loading}
      />
      <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
        {target.reference} · {target.department} · {target.practitioner}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.two,
  },
  center: {
    textAlign: 'center',
  },
});
