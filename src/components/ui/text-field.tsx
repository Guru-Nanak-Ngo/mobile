import type { ReactNode, Ref } from 'react';
import {
  StyleSheet,
  TextInput,
  View,
  type TextInputInstance,
  type TextInputProps,
} from 'react-native';

import { MaxFontSizeMultiplier, ThemedText } from '@/components/themed-text';
import { Fonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type TextFieldProps = TextInputProps & {
  label: string;
  error?: string;
  /** Optional element rendered inside the field on the right, e.g. a show/hide toggle. */
  accessory?: ReactNode;
  ref?: Ref<TextInputInstance>;
};

export function TextField({ label, error, accessory, style, ref, ...inputProps }: TextFieldProps) {
  const theme = useTheme();

  return (
    <View style={styles.container}>
      <ThemedText type="smallBold">{label}</ThemedText>
      <View
        style={[
          styles.inputRow,
          { backgroundColor: theme.backgroundElement, borderColor: error ? theme.danger : theme.border },
        ]}>
        <TextInput
          ref={ref}
          placeholderTextColor={theme.textSecondary}
          maxFontSizeMultiplier={MaxFontSizeMultiplier}
          accessibilityLabel={label}
          style={[styles.input, { color: theme.text }, style]}
          {...inputProps}
        />
        {accessory}
      </View>
      {error ? (
        <ThemedText type="small" themeColor="danger" accessibilityLiveRegion="polite">
          {error}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.one,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: Spacing.three,
    paddingHorizontal: Spacing.three,
  },
  input: {
    flex: 1,
    fontFamily: Fonts.sans,
    fontSize: 16,
    paddingVertical: Spacing.three,
  },
});
