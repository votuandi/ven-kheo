// Bộ bảng giá mẫu theo nghề cho người mới: có sẵn hạng mục rồi tự sửa giá. Giá là số minh họa, không phải giá
// thị trường; người dùng sửa lại theo giá của mình. Tên hạng mục và đơn vị nằm trong tệp ngôn ngữ.
import { t, type TranslationKey } from '@/core/i18n';

import type { PriceItem } from './schema';

export const templateIds = ['dien-lanh', 'son-sua', 'dien-nuoc'] as const;
export type TemplateId = (typeof templateIds)[number];

type Unit = 'machine' | 'time' | 'piece' | 'squareMeter' | 'meter' | 'set' | 'day';
type TemplateItem = { key: string; unit: Unit; unitPrice: number };

const TEMPLATES: Readonly<Record<TemplateId, readonly TemplateItem[]>> = {
  'dien-lanh': [
    { key: 'cleanWall', unit: 'machine', unitPrice: 150000 },
    { key: 'gasR32', unit: 'time', unitPrice: 350000 },
    { key: 'capacitor', unit: 'piece', unitPrice: 180000 },
    { key: 'install', unit: 'set', unitPrice: 400000 },
    { key: 'copperPipe', unit: 'meter', unitPrice: 180000 },
  ],
  'son-sua': [
    { key: 'paintInside', unit: 'squareMeter', unitPrice: 45000 },
    { key: 'paintOutside', unit: 'squareMeter', unitPrice: 60000 },
    { key: 'putty', unit: 'squareMeter', unitPrice: 25000 },
    { key: 'waterproof', unit: 'squareMeter', unitPrice: 150000 },
    { key: 'labor', unit: 'day', unitPrice: 400000 },
  ],
  'dien-nuoc': [
    { key: 'socket', unit: 'piece', unitPrice: 80000 },
    { key: 'wiring', unit: 'meter', unitPrice: 30000 },
    { key: 'shower', unit: 'piece', unitPrice: 150000 },
    { key: 'unclog', unit: 'time', unitPrice: 300000 },
    { key: 'leakCheck', unit: 'time', unitPrice: 200000 },
  ],
};

export const templateTitle = (id: TemplateId): TranslationKey => `modules.bao-gia.templates.${id}.title`;

/** Hạng mục của một bộ mẫu, mã ổn định theo bộ để thêm lại không bị trùng. */
export function templateItems(id: TemplateId): PriceItem[] {
  return TEMPLATES[id].map((item) => ({
    id: `mau-${id}-${item.key}`,
    name: t(`modules.bao-gia.templates.${id}.items.${item.key}` as TranslationKey),
    unit: t(`modules.bao-gia.units.${item.unit}`),
    unitPrice: item.unitPrice,
  }));
}

/** Thêm bộ mẫu vào bảng giá; hạng mục đã có (cùng mã) giữ nguyên giá người dùng đã sửa. */
export function mergeTemplate(list: readonly PriceItem[], id: TemplateId): PriceItem[] {
  const have = new Set(list.map((item) => item.id));
  return [...list, ...templateItems(id).filter((item) => !have.has(item.id))];
}
