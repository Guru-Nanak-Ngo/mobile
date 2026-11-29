import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { capitalize } from '@/lib/format';
import type { Consultation } from '@/lib/consultations-api';

/** Patient identity plus the nurse's triage and latest vitals, from the consultation context. */
export function PatientBanner({ consultation }: { consultation: Consultation }) {
  const { patient, context, appointment } = consultation;
  const triage = context?.triage;
  const vitals = context?.latest_vitals;

  const identity = [
    patient?.gender ? capitalize(patient.gender) : null,
    patient?.age != null ? `${patient.age} yrs` : null,
    patient?.patient_no,
    appointment?.reference,
  ]
    .filter(Boolean)
    .join(' · ');

  const vitalsLine = vitals
    ? [
        vitals.temperature_c != null ? `T ${vitals.temperature_c} °C` : null,
        vitals.pulse_bpm != null ? `P ${vitals.pulse_bpm}` : null,
        vitals.blood_pressure?.display ? `BP ${vitals.blood_pressure.display}` : null,
        vitals.spo2 != null ? `SpO₂ ${vitals.spo2}%` : null,
      ]
        .filter(Boolean)
        .join(' · ')
    : '';

  return (
    <ThemedView type="backgroundElement" style={styles.container}>
      <ThemedText type="smallBold" style={styles.name}>
        {patient?.full_name ?? 'Patient'}
      </ThemedText>
      {identity ? (
        <ThemedText type="small" themeColor="textSecondary">
          {identity}
        </ThemedText>
      ) : null}

      {(triage?.priority || triage?.chief_complaint) && (
        <View style={styles.row}>
          {triage.priority ? (
            <ThemedView
              type={triage.priority === 'emergency' || triage.priority === 'urgent' ? 'dangerBackground' : 'backgroundSelected'}
              style={styles.priority}>
              <ThemedText
                type="smallBold"
                themeColor={triage.priority === 'emergency' || triage.priority === 'urgent' ? 'danger' : 'text'}>
                {capitalize(triage.priority)}
              </ThemedText>
            </ThemedView>
          ) : null}
          {triage.chief_complaint ? (
            <ThemedText type="small" style={styles.flex}>
              {triage.chief_complaint}
            </ThemedText>
          ) : null}
        </View>
      )}

      {vitalsLine ? (
        <ThemedText type="small" themeColor="textSecondary">
          {vitalsLine}
        </ThemedText>
      ) : null}

      {triage?.flags?.map((flag) => (
        <ThemedText key={flag.message} type="small" themeColor="danger">
          • {flag.message}
        </ThemedText>
      ))}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.one,
  },
  name: {
    fontSize: 20,
    lineHeight: 26,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    marginTop: Spacing.one,
  },
  priority: {
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    borderRadius: Spacing.two,
  },
  flex: {
    flex: 1,
  },
});
