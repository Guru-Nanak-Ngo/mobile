/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://unistyl.es/), etc.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#000000',
    background: '#ffffff',
    backgroundElement: '#F0F0F3',
    backgroundSelected: '#E0E1E6',
    textSecondary: '#60646C',
    tint: '#208AEF',
    onTint: '#ffffff',
    danger: '#D93036',
    dangerBackground: '#FFF0F0',
    success: '#18794E',
    successBackground: '#E9F9EE',
    warning: '#AB6400',
    warningBackground: '#FFF7E0',
    border: '#D9D9E0',
  },
  dark: {
    text: '#ffffff',
    background: '#000000',
    backgroundElement: '#212225',
    backgroundSelected: '#2E3135',
    textSecondary: '#B0B4BA',
    tint: '#3C9FFE',
    onTint: '#ffffff',
    danger: '#FF6369',
    dangerBackground: '#3B1219',
    success: '#3DD68C',
    successBackground: '#132D21',
    warning: '#FFCA16',
    warningBackground: '#302008',
    border: '#3A3D42',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

/** Chrome drawn on top of a live camera feed, which looks the same in light and dark mode. */
export const CameraChrome = {
  background: '#000000',
  scrim: 'rgba(0, 0, 0, 0.55)',
  foreground: '#ffffff',
} as const;

/**
 * Bundled fonts (assets/fonts). They're embedded at build time by the expo-font plugin in
 * app.json and also loaded at startup by `useAppFonts` (for Expo Go and web), so text and
 * icons never depend on device/OEM fonts that may lack glyphs or clip bold text.
 */
export const AppFontFamily = 'Inter';
export const IconFontFamily = 'MaterialSymbols';

export const Fonts = Platform.select({
  ios: {
    sans: AppFontFamily,
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: AppFontFamily,
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: `${AppFontFamily}, var(--font-display)`,
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
