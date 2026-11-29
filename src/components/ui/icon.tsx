import { StyleSheet, Text } from 'react-native';

import { Icons, type IconProps } from '@/components/ui/icons';
import { IconFontFamily } from '@/constants/theme';

export type { IconName } from '@/components/ui/icons';

/**
 * Android and web: a glyph from the bundled Material Symbols font, which is embedded at build
 * time (expo-font plugin in app.json) and loaded at startup in the root layout. We don't use
 * expo-symbols' SymbolView here: on Android it loads its own font copy lazily per icon and
 * silently shows nothing (or a box) if that fails on a device. iOS uses icon.ios.tsx.
 */
export function Icon({ name, size = 24, color }: IconProps) {
  return (
    <Text
      aria-hidden
      accessible={false}
      // Icons have a fixed box; the system font scale must not grow the glyph out of it.
      allowFontScaling={false}
      style={[styles.glyph, { color, fontSize: size, lineHeight: size, width: size, height: size }]}>
      {String.fromCharCode(Icons[name].material)}
    </Text>
  );
}

const styles = StyleSheet.create({
  glyph: {
    fontFamily: IconFontFamily,
    fontWeight: 'normal',
    fontStyle: 'normal',
    textAlign: 'center',
    textAlignVertical: 'center',
    includeFontPadding: false,
  },
});
