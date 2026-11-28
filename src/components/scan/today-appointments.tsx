import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { Spacing } from '@/constants/theme';
import { formatTime } from '@/lib/format';
import type { TodayAppointment } from '@/lib/tags-api';

type TodayAppointmentsProps = {
  appointments: TodayAppointment[];
  checkingInId: string | null;
  canCheckIn: boolean;
  onCheckIn: (id: string) => void;
};

export function TodayAppointments({ appointments, checkingInId, canCheckIn, onCheckIn }: TodayAppointmentsProps) {
  return (
    <View style={styles.section}>
      <ThemedText type="smallBold">Appointments today</ThemedText>
      {appointments.length === 0 ? (
        <ThemedText type="small" themeColor="textSecondary">
          None booked for today.
        </ThemedText>
      ) : (
        appointments.map((appointment) => (
          <ThemedView key={appointment.id} type="backgroundElement" style={styles.item}>
            <View style={styles.itemHeader}>
              <ThemedText type="smallBold">
                {formatTime(appointment.start_at)} · {appointment.department}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {appointment.status.label}
                {appointment.queue_number ? ` · #${appointment.queue_number}` : ''}
              </ThemedText>
            </View>
            <ThemedText type="small" themeColor="textSecondary">
              {appointment.practitioner} · {appointment.reference}
            </ThemedText>
            {canCheckIn && appointment.status.value === 'approved' && (
              <Button
                title="Check in"
                onPress={() => onCheckIn(appointment.id)}
                loading={checkingInId === appointment.id}
                disabled={checkingInId !== null && checkingInId !== appointment.id}
              />
            )}
          </ThemedView>
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.two,
  },
  item: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.two,
  },
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.two,
    flexWrap: 'wrap',
  },
});
