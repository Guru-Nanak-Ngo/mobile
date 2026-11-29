import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { ColorValue } from 'react-native';

/** SF Symbols on iOS, Material Symbols on Android and web. */
const Icons = {
  scan: { ios: 'qrcode.viewfinder', android: 'qr_code_scanner', web: 'qr_code_scanner' },
  success: { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' },
  invalid: { ios: 'xmark.octagon.fill', android: 'error', web: 'error' },
  locked: { ios: 'hand.raised.fill', android: 'block', web: 'block' },
  offline: { ios: 'wifi.slash', android: 'cloud_off', web: 'cloud_off' },
  emergency: { ios: 'cross.case.fill', android: 'emergency', web: 'emergency' },
  close: { ios: 'xmark', android: 'close', web: 'close' },
  warning: { ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' },
  person: { ios: 'person.fill', android: 'person', web: 'person' },
  torchOn: { ios: 'flashlight.on.fill', android: 'flashlight_on', web: 'flashlight_on' },
  torchOff: { ios: 'flashlight.off.fill', android: 'flashlight_off', web: 'flashlight_off' },
  keyboard: { ios: 'keyboard', android: 'keyboard', web: 'keyboard' },
  link: { ios: 'link', android: 'link', web: 'link' },
  info: { ios: 'info.circle.fill', android: 'info', web: 'info' },
  search: { ios: 'magnifyingglass', android: 'search', web: 'search' },
  mic: { ios: 'mic.fill', android: 'mic', web: 'mic' },
  checkboxOn: { ios: 'checkmark.square.fill', android: 'check_box', web: 'check_box' },
  checkboxOff: { ios: 'square', android: 'check_box_outline_blank', web: 'check_box_outline_blank' },
} satisfies Record<string, SymbolViewProps['name']>;

export type IconName = keyof typeof Icons;

type IconProps = {
  name: IconName;
  size?: number;
  color: ColorValue;
};

export function Icon({ name, size = 24, color }: IconProps) {
  return <SymbolView name={Icons[name]} size={size} tintColor={color} />;
}
