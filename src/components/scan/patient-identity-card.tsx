import { StyleSheet, View } from 'react-native';

import { AlertBanner } from '@/components/scan/alert-banner';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Icon } from '@/components/ui/icon';
import { Spacing } from '@/constants/theme';
import { useSameNameCount } from '@/hooks/use-same-name-count';
import { useTheme } from '@/hooks/use-theme';
import { capitalize, formatDate, formatTime } from '@/lib/format';
import type { ScannedPatient } from '@/lib/tags-api';
import type { Visit } from '@/lib/visits-api';

type PatientIdentityCardProps = {
  /** `phone` may be omitted (e.g. /lab/scan doesn't return it); the row is then hidden. */
  patient: Omit<ScannedPatient, 'phone'> & { phone?: ScannedPatient['phone'] };
  /** Omit to hide the visit row entirely; `null` shows "No active visit". */
  visit?: Visit | null;
  tagCode: string;
  token: string | null;
};

function describeVisit(visit: Visit) {
  const parts = [`${capitalize(visit.type)} · ${visit.visit_no}`];
  const where = visit.location ?? visit.department?.name;
  if (where) parts.push(where);
  if (visit.practitioner) parts.push(visit.practitioner.name);
  parts.push(`since ${formatTime(visit.opened_at)}, ${formatDate(visit.opened_at)}`);
  return parts.join(' · ');
}

export function PatientIdentityCard({ patient, visit, tagCode, token }: PatientIdentityCardProps) {
  const theme = useTheme();
  const sameNameCount = useSameNameCount(patient.id, patient.full_name, token);

  const demographics = [
    patient.gender ? capitalize(patient.gender) : null,
    patient.age !== null ? `${patient.age} yrs` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <ThemedView type="backgroundElement" style={styles.card}>
      <View style={styles.nameRow}>
        <View style={[styles.avatar, { backgroundColor: theme.backgroundSelected }]}>
          <Icon name="person" size={22} color={theme.textSecondary} />
        </View>
        <View style={styles.nameBlock}>
          <ThemedText type="smallBold" style={styles.name}>
            {patient.full_name}
          </ThemedText>
          <ThemedText type="smallBold" style={styles.dob}>
            {patient.date_of_birth ? `Born ${formatDate(patient.date_of_birth)}` : 'Date of birth not on file'}
          </ThemedText>
          {demographics ? (
            <ThemedText type="small" themeColor="textSecondary">
              {demographics}
            </ThemedText>
          ) : null}
        </View>
      </View>

      {sameNameCount !== null && sameNameCount > 0 && (
        <AlertBanner
          level="warning"
          message={`${sameNameCount === 1 ? '1 other patient has' : `${sameNameCount} other patients have`} this name. Confirm date of birth and phone with the patient.`}
        />
      )}

      <View style={styles.rows}>
        <Row label="Hospital no." value={patient.patient_no} />
        {patient.phone !== undefined && (
          <Row label="Phone" value={patient.phone ? `•••• ${patient.phone.slice(-4)}` : 'Not on file'} />
        )}
        {visit !== undefined && (
          <Row label="Visit" value={visit ? describeVisit(visit) : 'No active visit'} />
        )}
        <Row label="Tag" value={tagCode} />
      </View>
    </ThemedView>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <ThemedText type="small" themeColor="textSecondary" style={styles.rowLabel}>
        {label}
      </ThemedText>
      <ThemedText type="small" style={styles.rowValue}>
        {value}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.four,
    borderRadius: Spacing.four,
    gap: Spacing.three,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nameBlock: {
    flex: 1,
    gap: Spacing.half,
  },
  name: {
    fontSize: 22,
    lineHeight: 28,
  },
  dob: {
    fontSize: 16,
  },
  rows: {
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  rowLabel: {
    width: 96,
  },
  rowValue: {
    flex: 1,
  },
});
