import { useFonts } from 'expo-font';

import { AppFontFamily, IconFontFamily } from '@/constants/theme';

/**
 * Registers the bundled fonts under the family names used in styles. In native builds the
 * expo-font plugin (app.json) has already embedded them, so this resolves immediately; in
 * Expo Go and on web it loads them from the bundle.
 *
 * Returns true once fonts are usable, or once loading failed (the app then falls back to
 * system fonts rather than staying on the splash screen).
 */
export function useAppFonts() {
  const [loaded, error] = useFonts([
    {
      fontFamily: AppFontFamily,
      fontDefinitions: [
        { path: require('@/assets/fonts/Inter_400Regular.ttf'), weight: 400 },
        { path: require('@/assets/fonts/Inter_500Medium.ttf'), weight: 500 },
        { path: require('@/assets/fonts/Inter_600SemiBold.ttf'), weight: 600 },
        { path: require('@/assets/fonts/Inter_700Bold.ttf'), weight: 700 },
      ],
    },
    {
      fontFamily: IconFontFamily,
      fontDefinitions: [{ path: require('@/assets/fonts/MaterialSymbols_400Regular.ttf'), weight: 400 }],
    },
  ]);

  if (error && __DEV__) {
    console.warn('Failed to load bundled fonts; falling back to system fonts.', error);
  }

  return loaded || error !== null;
}
