import type { SymbolViewProps } from 'expo-symbols';
import type { ColorValue } from 'react-native';

type SFSymbol = Extract<SymbolViewProps['name'], string>;

/**
 * Every icon the app uses. `ios` is an SF Symbol (rendered natively on iOS); `material` is the
 * Material Symbols codepoint drawn from the bundled font on Android and web — verified against
 * assets/fonts/MaterialSymbols_400Regular.ttf. Look up new ones at https://fonts.google.com/icons.
 */
export const Icons = {
  scan: { ios: 'qrcode.viewfinder', material: 0xf206 }, // qr_code_scanner
  success: { ios: 'checkmark.circle.fill', material: 0xe86c }, // check_circle
  invalid: { ios: 'xmark.octagon.fill', material: 0xe000 }, // error
  locked: { ios: 'hand.raised.fill', material: 0xe14b }, // block
  offline: { ios: 'wifi.slash', material: 0xe2c1 }, // cloud_off
  emergency: { ios: 'cross.case.fill', material: 0xe1eb }, // emergency
  close: { ios: 'xmark', material: 0xe5cd }, // close
  warning: { ios: 'exclamationmark.triangle.fill', material: 0xe002 }, // warning
  person: { ios: 'person.fill', material: 0xe7fd }, // person
  torchOn: { ios: 'flashlight.on.fill', material: 0xf00b }, // flashlight_on
  torchOff: { ios: 'flashlight.off.fill', material: 0xf00a }, // flashlight_off
  keyboard: { ios: 'keyboard', material: 0xe312 }, // keyboard
  link: { ios: 'link', material: 0xe157 }, // link
  info: { ios: 'info.circle.fill', material: 0xe88e }, // info
  search: { ios: 'magnifyingglass', material: 0xe8b6 }, // search
  mic: { ios: 'mic.fill', material: 0xe029 }, // mic
  checkout: { ios: 'rectangle.portrait.and.arrow.right', material: 0xe9ba }, // logout
  checkboxOn: { ios: 'checkmark.square.fill', material: 0xe834 }, // check_box
  checkboxOff: { ios: 'square', material: 0xe835 }, // check_box_outline_blank
  chevronRight: { ios: 'chevron.right', material: 0xe5cc }, // chevron_right
  external: { ios: 'arrow.up.right.square', material: 0xe89e }, // open_in_new
  menu: { ios: 'line.3.horizontal', material: 0xe5d2 }, // menu
  home: { ios: 'house.fill', material: 0xe88a }, // home
  verify: { ios: 'checkmark.shield.fill', material: 0xe8e8 }, // verified_user
} satisfies Record<string, { ios: SFSymbol; material: number }>;

export type IconName = keyof typeof Icons;

export type IconProps = {
  name: IconName;
  size?: number;
  color: ColorValue;
};
