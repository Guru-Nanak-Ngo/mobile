import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { AlertBanner } from '@/components/scan/alert-banner';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { usePatientSearch } from '@/hooks/use-patient-search';
import type { ScanMode } from '@/hooks/use-tag-scan';
import { useTheme } from '@/hooks/use-theme';
import { ApiError } from '@/lib/api-client';
import { capitalize, formatDate } from '@/lib/format';
import type { Patient } from '@/lib/patients-api';

type PairTagPanelProps = {
  tagCode: string;
  mode: ScanMode;
  token: string | null;
  onPair: (patient: Patient, replace: boolean) => Promise<void>;
  onCancel: () => void;
};

/** 409 from /tags/pair when the patient already wears another tag. */
function isAlreadyWearingTag(error: unknown) {
  return error instanceof ApiError && error.status === 409 && /already wears/i.test(error.message);
}

export function PairTagPanel({ tagCode, mode, token, onPair, onCancel }: PairTagPanelProps) {
  const theme = useTheme();
  const { query, results, status, error: searchError, search } = usePatientSearch(token);
  const [selected, setSelected] = useState<Patient | null>(null);
  const [pairing, setPairing] = useState(false);
  const [pairError, setPairError] = useState<{ message: string; canReplace: boolean } | null>(null);

  async function handlePair(replace: boolean) {
    if (!selected || pairing) return;
    setPairing(true);
    setPairError(null);
    try {
      await onPair(selected, replace);
    } catch (error) {
      setPairError({
        message: error instanceof ApiError ? error.message : 'Could not pair the tag. Try again.',
        canReplace: !replace && isAlreadyWearingTag(error),
      });
      setPairing(false);
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <ThemedText type="subtitle" style={styles.title}>
          Pair {tagCode}
        </ThemedText>
        <ThemedText themeColor="textSecondary">
          {mode === 'emergency'
            ? 'Find the patient. An emergency visit is opened (or their active visit reused) and the tag is paired to it.'
            : "Find the patient. The tag is paired to their active visit, or a new outpatient visit if they don't have one."}
        </ThemedText>
      </View>

      <TextField
        label="Find patient"
        value={query}
        onChangeText={(text) => {
          search(text);
          setSelected(null);
          setPairError(null);
        }}
        placeholder="Name, phone or hospital no."
        autoCorrect={false}
        autoFocus
        editable={!pairing}
      />

      {status === 'loading' && <ActivityIndicator color={theme.textSecondary} />}
      {status === 'error' && searchError && <AlertBanner level="danger" message={searchError} />}
      {status === 'done' && results.length === 0 && (
        <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
          No patients match “{query.trim()}”. Register them at the front-desk system first.
        </ThemedText>
      )}

      {results.length > 0 && (
        <View style={styles.results}>
          {results.map((patient) => {
            const isSelected = selected?.id === patient.id;
            return (
              <Pressable
                key={patient.id}
                onPress={() => {
                  setSelected(patient);
                  setPairError(null);
                }}
                disabled={pairing}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                style={[
                  styles.result,
                  {
                    backgroundColor: theme.backgroundElement,
                    borderColor: isSelected ? theme.tint : 'transparent',
                  },
                ]}>
                <ThemedText type="smallBold">{patient.full_name}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {[
                    patient.date_of_birth ? `Born ${formatDate(patient.date_of_birth)}` : 'DOB not on file',
                    patient.gender ? capitalize(patient.gender) : null,
                    patient.patient_no,
                    patient.phone ? `•••• ${patient.phone.slice(-4)}` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>
      )}

      {pairError && <AlertBanner level="danger" message={pairError.message} />}

      <ThemedView style={styles.actions}>
        {pairError?.canReplace ? (
          <Button
            title="Replace their current tag"
            variant="danger"
            onPress={() => handlePair(true)}
            loading={pairing}
          />
        ) : (
          <Button
            title={selected ? `Pair to ${selected.full_name}` : 'Select a patient'}
            variant={mode === 'emergency' ? 'danger' : 'primary'}
            onPress={() => handlePair(false)}
            loading={pairing}
            disabled={!selected}
          />
        )}
        <Button title="Back" variant="secondary" onPress={onCancel} disabled={pairing} />
      </ThemedView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.three,
  },
  header: {
    gap: Spacing.two,
  },
  title: {
    fontSize: 26,
    lineHeight: 32,
  },
  center: {
    textAlign: 'center',
  },
  results: {
    gap: Spacing.two,
  },
  result: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    borderWidth: 2,
    gap: Spacing.half,
  },
  actions: {
    gap: Spacing.two,
  },
});
