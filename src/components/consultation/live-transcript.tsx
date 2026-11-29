import { useRef } from 'react';
import { ScrollView, StyleSheet, type ScrollViewInstance } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import type { TranscriptLine } from '@/hooks/use-consultation-session';

/** Transcript text returned by the API for each uploaded audio chunk. Read-only. */
export function LiveTranscript({ lines }: { lines: TranscriptLine[] }) {
  const scrollRef = useRef<ScrollViewInstance>(null);

  return (
    <ThemedView type="backgroundElement" style={styles.container}>
      <ThemedText type="smallBold">Transcript</ThemedText>
      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={styles.content}
        nestedScrollEnabled
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}>
        {lines.length === 0 ? (
          <ThemedText type="small" themeColor="textSecondary">
            Text appears here as each ~10 s of audio is transcribed by the server.
          </ThemedText>
        ) : (
          <ThemedText style={styles.text}>{lines.map((line) => line.text.trim()).join(' ')}</ThemedText>
        )}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.two,
  },
  scroll: {
    maxHeight: 320,
    minHeight: 120,
  },
  content: {
    paddingBottom: Spacing.two,
  },
  text: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: 400,
  },
});
