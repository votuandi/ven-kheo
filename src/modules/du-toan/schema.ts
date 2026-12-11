// Trường nhập và bản ghi của Dự toán sửa nhà (US-19). Khóa trường cũng là khóa trong số đã lưu.
import type { ConstructionNorms } from '@/core/fee-table';
import type { TranslationKey } from '@/core/i18n';

import { JOB_KINDS, type JobKind } from './calc';

export const MODULE_ID = 'du-toan';
export { JOB_KINDS, type JobKind };

export type FieldSpec = {
  key: string;
  label: TranslationKey;
  /** `quantity`: kích thước, số lượng, có thể có phần lẻ (`4,2`). `percent`: phần trăm (`5`). `money`: tiền. */
  kind: 'money' | 'quantity' | 'percent';
  unit?: TranslationKey;
  /** Trường là một định mức: giá trị mặc định lấy từ tệp cấu hình, sửa được, khôi phục được (AC 4). */
  norm?: keyof ConstructionNorms;
};

/** Một nhóm trường trên màn: kích thước, vật tư, giá. */
export type FieldGroup = { label: TranslationKey; fields: readonly FieldSpec[] };

const f = (key: string, kind: FieldSpec['kind'], unit?: TranslationKey, norm?: keyof ConstructionNorms): FieldSpec => ({
  key,
  label: `modules.du-toan.fields.${key}` as TranslationKey,
  kind,
  ...(unit ? { unit } : {}),
  ...(norm ? { norm } : {}),
});

const M: TranslationKey = 'modules.du-toan.units.m';
const M2: TranslationKey = 'modules.du-toan.units.m2';
const M3: TranslationKey = 'modules.du-toan.units.m3';
const CM: TranslationKey = 'modules.du-toan.units.cm';
const PCT: TranslationKey = 'modules.du-toan.units.percent';

const tileFields = (norm: 'floorTileWaste' | 'wallTileWaste'): FieldGroup => ({
  label: 'modules.du-toan.groups.tiles',
  fields: [
    f('tileLengthCm', 'quantity', CM),
    f('tileWidthCm', 'quantity', CM),
    f('wasteRate', 'percent', PCT, norm),
    f('tilesPerBox', 'quantity', 'modules.du-toan.units.tiles'),
    f('boxPrice', 'money'),
  ],
});

/** Các nhóm trường của từng loại việc, theo thứ tự trên màn. Nhóm đầu là kích thước. */
export const JOB_GROUPS: Readonly<Record<JobKind, readonly FieldGroup[]>> = {
  floor: [{ label: 'modules.du-toan.groups.floorSize', fields: [f('length', 'quantity', M), f('width', 'quantity', M)] }, tileFields('floorTileWaste')],
  wall: [
    { label: 'modules.du-toan.groups.wallSize', fields: [f('wallLength', 'quantity', M), f('height', 'quantity', M), f('openingsArea', 'quantity', M2)] },
    tileFields('wallTileWaste'),
  ],
  paint: [
    { label: 'modules.du-toan.groups.wallSize', fields: [f('perimeter', 'quantity', M), f('height', 'quantity', M), f('openingsArea', 'quantity', M2)] },
    {
      label: 'modules.du-toan.groups.paint',
      fields: [
        f('coats', 'quantity', 'modules.du-toan.units.coats'),
        f('coverageM2PerLitre', 'quantity', 'modules.du-toan.units.m2PerLitre', 'paintCoverageM2PerLitre'),
        f('litresPerCan', 'quantity', 'modules.du-toan.units.litres'),
        f('canPrice', 'money'),
      ],
    },
  ],
  concrete: [
    { label: 'modules.du-toan.groups.concreteSize', fields: [f('length', 'quantity', M), f('width', 'quantity', M), f('thicknessCm', 'quantity', CM)] },
    {
      label: 'modules.du-toan.groups.mix',
      fields: [
        f('wasteRate', 'percent', PCT, 'concreteWaste'),
        f('cementKgPerM3', 'quantity', 'modules.du-toan.units.kg', 'cementKgPerM3'),
        f('sandM3PerM3', 'quantity', M3, 'sandM3PerM3'),
        f('stoneM3PerM3', 'quantity', M3, 'stoneM3PerM3'),
        f('cementBagKg', 'quantity', 'modules.du-toan.units.kg', 'cementBagKg'),
      ],
    },
    { label: 'modules.du-toan.groups.prices', fields: [f('bagPrice', 'money'), f('sandPrice', 'money'), f('stonePrice', 'money')] },
  ],
};

export function fieldsOf(kind: JobKind): FieldSpec[] {
  return JOB_GROUPS[kind].flatMap((group) => group.fields);
}

/** Trường kích thước của mỗi loại việc: xóa đi sau khi thêm vào dự toán để nhập phòng tiếp theo. */
export function sizeFieldsOf(kind: JobKind): readonly FieldSpec[] {
  return JOB_GROUPS[kind][0]?.fields ?? [];
}

/** Số lớp sơn điền sẵn. Không phải định mức: mỗi việc mỗi khác. */
export const DEFAULT_COATS = 2;

/** Chuỗi đang hiện trong từng ô của mỗi loại việc. */
export type Texts = Record<string, string>;
export type JobTexts = Record<JobKind, Texts>;

/** Một việc đã thêm vào dự toán: loại việc và số đã nhập (chưa tính). */
export type EstimateItem = { kind: JobKind; values: Readonly<Record<string, number>> };

/** Trạng thái màn: loại việc đang chọn, số trong ô của từng loại việc, các việc đã thêm vào dự toán. */
export type DuToanState = { kind: JobKind; texts: JobTexts; items: readonly EstimateItem[] };
