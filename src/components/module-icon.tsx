import { SymbolView } from 'expo-symbols';

import type { ModuleIcon as Icon } from '@/core/module-registry';

type Props = { icon: Icon; color: string; size?: number };

/** Biểu tượng của hệ điều hành: SF Symbols trên iOS, Material Symbols trên Android. */
export function ModuleIcon({ icon, color, size = 24 }: Props) {
  return <SymbolView name={icon} tintColor={color} size={size} accessible={false} importantForAccessibility="no" />;
}
