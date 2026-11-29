import { NativeTabs } from 'expo-router/native-tabs';
import { useColorScheme } from 'react-native';

import { Colors } from '@/constants/theme';
import { useAppActions } from '@/hooks/use-app-actions';

/**
 * Role-based native tab bar. Each tab is one of the user's actions (see useAppActions):
 * receptionist → Home, Check in, Check out · doctor → Home, Scan, Record · lab → Home, Verify.
 * Tabs the user can't use are hidden (and can't be navigated to).
 *
 * Android icons are PNGs rendered from the bundled Material Symbols font
 * (scripts/generate-tab-icons.py); iOS uses SF Symbols.
 */
export default function AppTabs() {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const { byKey } = useAppActions();

  const identify = byKey('identify');
  const notes = byKey('notes');
  const checkout = byKey('checkout');
  const verify = byKey('verify');

  return (
    <NativeTabs
      backgroundColor={colors.background}
      indicatorColor={colors.backgroundElement}
      labelStyle={{ selected: { color: colors.text } }}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf="house.fill"
          src={require('@/assets/images/tabIcons/home.png')}
          renderingMode="template"
        />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="identify" hidden={!identify}>
        <NativeTabs.Trigger.Label>{identify?.tabLabel ?? 'Scan'}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf="qrcode.viewfinder"
          src={require('@/assets/images/tabIcons/scan.png')}
          renderingMode="template"
        />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="notes" hidden={!notes}>
        <NativeTabs.Trigger.Label>{notes?.tabLabel ?? 'Record'}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf="mic.fill"
          src={require('@/assets/images/tabIcons/notes.png')}
          renderingMode="template"
        />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="checkout" hidden={!checkout}>
        <NativeTabs.Trigger.Label>{checkout?.tabLabel ?? 'Check out'}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf="rectangle.portrait.and.arrow.right"
          src={require('@/assets/images/tabIcons/checkout.png')}
          renderingMode="template"
        />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="verify" hidden={!verify}>
        <NativeTabs.Trigger.Label>{verify?.tabLabel ?? 'Verify'}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf="checkmark.shield.fill"
          src={require('@/assets/images/tabIcons/verify.png')}
          renderingMode="template"
        />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
