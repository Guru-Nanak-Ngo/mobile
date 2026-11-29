import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AlertBanner } from '@/components/scan/alert-banner';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import type { ConsultationNotes } from '@/lib/consultations-api';

const TEXT_SECTIONS: { key: keyof ConsultationNotes; label: string }[] = [
  { key: 'chief_complaint', label: 'Chief complaint' },
  { key: 'history_of_present_illness', label: 'History of present illness' },
  { key: 'examination', label: 'Examination' },
  { key: 'assessment', label: 'Assessment' },
  { key: 'plan', label: 'Plan' },
  { key: 'follow_up', label: 'Follow-up' },
  { key: 'patient_advice', label: 'Patient advice' },
];

/** Read-only rendering of the AI draft / signed notes. Red flags and gaps are shown first. */
export function NotesView({ notes }: { notes: ConsultationNotes }) {
  return (
    <View style={styles.container}>
      {notes.red_flags && notes.red_flags.length > 0 && (
        <AlertBanner level="danger" message={`Red flags: ${notes.red_flags.join('; ')}`} />
      )}
      {notes.missing_information && notes.missing_information.length > 0 && (
        <AlertBanner level="warning" message={`Missing information: ${notes.missing_information.join('; ')}`} />
      )}

      <ThemedView type="backgroundElement" style={styles.card}>
        {TEXT_SECTIONS.map(({ key, label }) => {
          const value = notes[key];
          return typeof value === 'string' && value.trim() ? (
            <Section key={key} label={label}>
              <ThemedText type="small">{value}</ThemedText>
            </Section>
          ) : null;
        })}

        {notes.diagnoses && notes.diagnoses.length > 0 && (
          <Section label="Diagnoses">
            {notes.diagnoses.map((diagnosis, index) => (
              <ThemedText key={`${diagnosis.description}-${index}`} type="small">
                • {diagnosis.description}
                {diagnosis.icd10 ? ` (${diagnosis.icd10})` : ''}
                {diagnosis.certainty ? ` · ${diagnosis.certainty}` : ''}
              </ThemedText>
            ))}
          </Section>
        )}

        {notes.medications && notes.medications.length > 0 && (
          <Section label="Medications">
            {notes.medications.map((medication, index) => (
              <ThemedText key={`${medication.name}-${index}`} type="small">
                •{' '}
                {[medication.name, medication.dose, medication.route, medication.frequency, medication.duration]
                  .filter(Boolean)
                  .join(' · ')}
              </ThemedText>
            ))}
          </Section>
        )}

        {notes.investigations && notes.investigations.length > 0 && (
          <Section label="Investigations">
            <ThemedText type="small">{notes.investigations.join(', ')}</ThemedText>
          </Section>
        )}
      </ThemedView>
    </View>
  );
}

function Section({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <ThemedText type="smallBold" themeColor="textSecondary">
        {label}
      </ThemedText>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.three,
  },
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.three,
  },
  section: {
    gap: Spacing.one,
  },
});
