import { SymbolView } from 'expo-symbols';

import { Icons, type IconProps } from '@/components/ui/icons';

export type { IconName } from '@/components/ui/icons';

/** iOS: native SF Symbols. Android and web use icon.tsx (bundled Material Symbols font). */
export function Icon({ name, size = 24, color }: IconProps) {
  return <SymbolView name={Icons[name].ios} size={size} tintColor={color} />;
}
