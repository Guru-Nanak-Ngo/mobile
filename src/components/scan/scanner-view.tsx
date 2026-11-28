import { CameraView, useCameraPermissions } from 'expo-camera';
import { useState } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { CameraChrome, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type ScannerViewProps = {
  onScan: (data: string) => void;
  /** Shows a "checking" overlay and stops reporting scans. */
  busy: boolean;
  accentColor: string;
};

export function ScannerView({ onScan, busy, accentColor }: ScannerViewProps) {
  const theme = useTheme();
  const [permission, requestPermission] = useCameraPermissions();
  const [torchOn, setTorchOn] = useState(false);

  if (!permission) {
    return (
      <ThemedView type="backgroundElement" style={[styles.frame, styles.centered]}>
        <ActivityIndicator color={theme.textSecondary} />
      </ThemedView>
    );
  }

  if (!permission.granted) {
    return (
      <ThemedView type="backgroundElement" style={[styles.frame, styles.centered, styles.permission]}>
        <Icon name="scan" size={40} color={theme.textSecondary} />
        <ThemedText type="smallBold" style={styles.center}>
          Camera access is needed to scan patient tags
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
          {permission.canAskAgain
            ? 'You can also type the code below.'
            : 'Camera access was denied. Enable it in Settings, or type the code below.'}
        </ThemedText>
        <Button
          title={permission.canAskAgain ? 'Allow camera' : 'Open settings'}
          onPress={() => (permission.canAskAgain ? requestPermission() : Linking.openSettings())}
        />
      </ThemedView>
    );
  }

  return (
    <View style={styles.frame}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        enableTorch={torchOn}
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={busy ? undefined : (result) => onScan(result.data)}
      />

      <View style={styles.reticleWrap}>
        <View style={[styles.reticle, { borderColor: accentColor }]} />
      </View>

      {busy && (
        <View style={styles.busyOverlay}>
          <ActivityIndicator color={CameraChrome.foreground} size="large" />
          <ThemedText type="smallBold" style={styles.onCamera}>
            Checking tag…
          </ThemedText>
        </View>
      )}

      {Platform.OS !== 'web' && (
        <Pressable
          onPress={() => setTorchOn((value) => !value)}
          accessibilityRole="button"
          accessibilityLabel={torchOn ? 'Turn torch off' : 'Turn torch on'}
          style={styles.torch}
          hitSlop={Spacing.two}>
          <Icon name={torchOn ? 'torchOn' : 'torchOff'} size={22} color={CameraChrome.foreground} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: '100%',
    aspectRatio: 1,
    maxHeight: 420,
    alignSelf: 'center',
    borderRadius: Spacing.four,
    overflow: 'hidden',
    backgroundColor: CameraChrome.background,
  },
  centered: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  permission: {
    gap: Spacing.three,
    padding: Spacing.four,
  },
  center: {
    textAlign: 'center',
  },
  reticleWrap: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    pointerEvents: 'none',
  },
  reticle: {
    width: '62%',
    aspectRatio: 1,
    borderWidth: 3,
    borderRadius: Spacing.four,
  },
  busyOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: CameraChrome.scrim,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
  },
  onCamera: {
    color: CameraChrome.foreground,
  },
  torch: {
    position: 'absolute',
    top: Spacing.three,
    right: Spacing.three,
    padding: Spacing.two,
    borderRadius: Spacing.five,
    backgroundColor: CameraChrome.scrim,
  },
});
