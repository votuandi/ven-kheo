// Chuyển trạng thái màn Lãi sàn thành bản ghi và ngược lại (US-08). Bản ghi giữ số đã nhập, mã sàn và mức
// phí người dùng sửa của sàn đang chọn (US-10, AC 7); kết quả luôn tính lại bằng bảng phí hiện hành.
import type { FeeTable, PlatformFees } from '@/core/fee-table';
import { formatMoneyInput, parseMoneyOrZero } from '@/core/money';
import type { RecordHeadline, RecordValue } from '@/core/records';

import { calcLaiSan, type LaiSanResult } from './calc';
import { resolveFees, type FeeOverrides, type FeeRow } from './fees';
import { EMPTY_TEXTS, FIELDS, isMoneyField, PLATFORM_KEY, type MoneyTexts, type RecordInputs } from './schema';

/** Khóa của mức phí đã sửa trong `inputs`: `fee.commission`. */
const FEE_PREFIX = 'fee.';

export function toRecordInputs(platformId: string, texts: MoneyTexts, overrides: FeeOverrides): Record<string, RecordValue> {
  const inputs: Record<string, RecordValue> = { [PLATFORM_KEY]: platformId };
  for (const field of FIELDS) {
    if (texts[field.key] !== '') inputs[field.key] = parseMoneyOrZero(texts[field.key]);
  }
  for (const [code, text] of Object.entries(overrides)) inputs[`${FEE_PREFIX}${code}`] = text;
  return inputs;
}

export type LaiSanState = { platformId?: string; texts: MoneyTexts; overrides: FeeOverrides };

export function fromRecordInputs(inputs: RecordInputs): LaiSanState {
  const texts = { ...EMPTY_TEXTS };
  const overrides: Record<string, string> = {};
  let platformId: string | undefined;
  for (const [key, value] of Object.entries(inputs)) {
    if (key === PLATFORM_KEY && typeof value === 'string') platformId = value;
    else if (isMoneyField(key) && typeof value === 'number') texts[key] = formatMoneyInput(String(value));
    else if (key.startsWith(FEE_PREFIX) && typeof value === 'string') overrides[key.slice(FEE_PREFIX.length)] = value;
  }
  return platformId === undefined ? { texts, overrides } : { platformId, texts, overrides };
}

export function findPlatform(table: FeeTable, id: string | undefined): PlatformFees {
  return table.platforms.find((p) => p.id === id) ?? table.platforms[0];
}

/** Tính Lãi sàn từ trạng thái màn hình với một bảng phí. */
export function computeLaiSan(table: FeeTable, state: LaiSanState): { platform: PlatformFees; rows: FeeRow[]; result: LaiSanResult } {
  const platform = findPlatform(table, state.platformId);
  const rows = resolveFees(platform.fees, state.overrides);
  const money = (key: keyof MoneyTexts) => parseMoneyOrZero(state.texts[key]);
  const result = calcLaiSan({
    price: money('price'),
    cost: money('cost'),
    voucher: money('voucher'),
    adsPerOrder: money('adsPerOrder'),
    packaging: money('packaging'),
    fees: rows.map((row) => row.fee),
  });
  return { platform, rows, result };
}

/** Con số chính của bản ghi (lãi mỗi đơn), tính lại bằng bảng phí hiện hành. */
export function summarizeRecord(inputs: RecordInputs, table: FeeTable): RecordHeadline {
  return { value: computeLaiSan(table, fromRecordInputs(inputs)).result.profit, kind: 'profit' };
}
