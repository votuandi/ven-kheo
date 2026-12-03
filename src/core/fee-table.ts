// Bảng phí sàn có số phiên bản (quy tắc 4). Bản đóng gói sẵn ở config/fees/default.json; bản tải từ xa
// cùng cấu trúc (US-10, src/core/fee-config.ts). Thêm sàn hay loại phí chỉ cần sửa tệp JSON (US-10 AC 8),
// nên tên hiển thị của sàn và của từng loại phí nằm trong tệp. Trường lạ được bỏ qua để bản cũ của app
// vẫn đọc được tệp mới.
import { formatMoney, formatRateInput } from '@/core/money';

import bundled from '../../config/fees/default.json';

/** Cơ sở tính phí phần trăm: giá bán, hay giá sau voucher shop chịu. */
export type FeeBase = 'price' | 'afterVoucher';

type FeeRuleInfo = {
  code: string;
  /** Tên hiển thị, ví dụ "Hoa hồng nền tảng". */
  name: string;
  /** Ngày áp dụng mức này, dạng `YYYY-MM-DD`. */
  effectiveFrom: string;
};
export type PercentFeeRule = FeeRuleInfo & {
  type: 'percent';
  /** 0.04 = 4% */
  rate: number;
  base: FeeBase;
  /** Mức trần mỗi đơn, số nguyên đồng. Không có nghĩa là không giới hạn. */
  cap?: number;
};
export type FixedFeeRule = FeeRuleInfo & { type: 'fixed'; /** Số nguyên đồng mỗi đơn */ amount: number };
export type FeeRule = PercentFeeRule | FixedFeeRule;

export type PlatformFees = {
  /** Mã sàn, dùng trong đo lường và bản ghi: `shopee`, `tiktok`, `lazada`. */
  id: string;
  /** Tên sàn hiện cho người dùng. */
  name: string;
  fees: readonly FeeRule[];
};

export type FeeTable = {
  version: number;
  /** Mức phí minh họa, chưa phải mức thật. Không phát hành khi còn `true`. */
  sample: boolean;
  /** Ngày cập nhật bảng phí, dạng `YYYY-MM-DD`. */
  updatedAt: string;
  /** Luôn có ít nhất một sàn; sàn đầu là mặc định. */
  platforms: readonly [PlatformFees, ...PlatformFees[]];
};

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const CODE = /^[a-z][a-zA-Z0-9]*$/;

function fail(message: string): never {
  throw new Error(`Bảng phí không hợp lệ: ${message}`);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isIsoDate(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const match = ISO_DATE.exec(value);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function isMoneyAmount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function parseRule(value: unknown, where: string): FeeRule {
  if (!isRecord(value)) fail(`${where} không phải đối tượng`);
  const { code, type, name, effectiveFrom } = value;
  if (typeof code !== 'string' || !CODE.test(code)) fail(`${where} thiếu mã phí`);
  if (typeof name !== 'string' || name.trim() === '') fail(`${where}.name`);
  if (!isIsoDate(effectiveFrom)) fail(`${where}.effectiveFrom`);
  const info = { code, name, effectiveFrom };
  if (type === 'percent') {
    const { rate, base, cap } = value;
    if (typeof rate !== 'number' || !Number.isFinite(rate) || rate < 0 || rate >= 1) fail(`${where}.rate`);
    if (base !== 'price' && base !== 'afterVoucher') fail(`${where}.base`);
    if (cap === undefined) return { ...info, type, rate, base };
    if (!isMoneyAmount(cap)) fail(`${where}.cap`);
    return { ...info, type, rate, base, cap };
  }
  if (type === 'fixed') {
    const { amount } = value;
    if (!isMoneyAmount(amount)) fail(`${where}.amount`);
    return { ...info, type, amount };
  }
  return fail(`${where}.type`);
}

function parsePlatform(value: unknown, index: number): PlatformFees {
  const where = `platforms[${index}]`;
  if (!isRecord(value)) fail(`${where} không phải đối tượng`);
  const { id, name, fees } = value;
  if (typeof id !== 'string' || !/^[a-z0-9]+$/.test(id)) fail(`${where}.id`);
  if (typeof name !== 'string' || name.trim() === '') fail(`${where}.name`);
  if (!Array.isArray(fees)) fail(`${where}.fees`);
  const rules = fees.map((fee, i) => parseRule(fee, `${where}.fees[${i}]`));
  if (new Set(rules.map((rule) => rule.code)).size !== rules.length) fail(`${where} có mã phí trùng`);
  return { id, name, fees: rules };
}

/** Kiểm và đọc một bảng phí. Sai cấu trúc thì ném lỗi, không đoán. */
export function parseFeeTable(value: unknown): FeeTable {
  if (!isRecord(value)) fail('không phải đối tượng');
  const { version, sample, updatedAt, platforms } = value;
  if (typeof version !== 'number' || !Number.isSafeInteger(version) || version < 1) fail('version');
  if (typeof sample !== 'boolean') fail('sample');
  if (!isIsoDate(updatedAt)) fail('updatedAt');
  if (!Array.isArray(platforms) || platforms.length === 0) fail('platforms');
  const [first, ...rest] = platforms.map(parsePlatform);
  if (!first) return fail('platforms');
  const parsed: FeeTable['platforms'] = [first, ...rest];
  if (new Set(parsed.map((p) => p.id)).size !== parsed.length) fail('mã sàn trùng');
  return { version, sample, updatedAt, platforms: parsed };
}

/** Bảng phí đóng gói sẵn, dùng khi mất mạng hoặc chưa tải bản mới. */
export const bundledFeeTable: FeeTable = parseFeeTable(bundled);

/** `2026-08-03` → `03/08/2026`. Đọc thẳng chuỗi, không qua múi giờ. */
export function formatFeeDate(isoDate: string): string {
  const match = ISO_DATE.exec(isoDate);
  if (!match) throw new RangeError(`Ngày không hợp lệ: ${isoDate}`);
  return `${match[3]}/${match[2]}/${match[1]}`;
}

/** Mức của một loại phí để hiện: `4%`, `4,5%`, `3.000 đ`. */
export function formatFeeValue(rule: FeeRule): string {
  return rule.type === 'percent' ? `${formatRateInput(rule.rate)}%` : formatMoney(rule.amount);
}
