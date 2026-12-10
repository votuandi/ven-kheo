// Chữ hiện cho lượng và đơn vị của vật tư: `200 g`, `1 kg`, `1 cái`.
import { t, type TranslationKey } from '@/core/i18n';
import { formatQuantity } from '@/core/money';

import type { Unit } from './calc';

const UNIT_LABELS: Record<Unit, TranslationKey> = {
  g: 'modules.gia-handmade.units.g',
  kg: 'modules.gia-handmade.units.kg',
  ml: 'modules.gia-handmade.units.ml',
  l: 'modules.gia-handmade.units.l',
  cai: 'modules.gia-handmade.units.cai',
  m: 'modules.gia-handmade.units.m',
};

/** `describeAmount(200, 'g')` → `200 g`; không có lượng thì chỉ tên đơn vị. */
export function describeAmount(amount: number | null, unit: Unit): string {
  const label = t(UNIT_LABELS[unit]);
  return amount === null ? label : `${formatQuantity(amount)} ${label}`;
}
