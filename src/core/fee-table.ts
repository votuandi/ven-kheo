// Bảng phí sàn có số phiên bản (quy tắc 4). Bản hiện tại là tệp đóng gói sẵn config/fees/default.json;
// US-10 thêm bản tải từ xa cùng cấu trúc và chọn bản mới nhất hợp lệ.
import bundled from '../../config/fees/default.json';

/** Cơ sở tính phí phần trăm: giá bán, hay giá sau voucher shop chịu. */
export type FeeBase = 'price' | 'afterVoucher';

export type PercentFeeRule = { code: string; type: 'percent'; /** 0.04 = 4% */ rate: number; base: FeeBase };
export type FixedFeeRule = { code: string; type: 'fixed'; /** Số nguyên đồng mỗi đơn */ amount: number };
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

function parseRule(value: unknown, where: string): FeeRule {
  if (!isRecord(value)) fail(`${where} không phải đối tượng`);
  const { code, type } = value;
  if (typeof code !== 'string' || !CODE.test(code)) fail(`${where} thiếu mã phí`);
  if (type === 'percent') {
    const { rate, base } = value;
    if (typeof rate !== 'number' || !Number.isFinite(rate) || rate < 0 || rate >= 1) fail(`${where}.rate`);
    if (base !== 'price' && base !== 'afterVoucher') fail(`${where}.base`);
    return { code, type, rate, base };
  }
  if (type === 'fixed') {
    const { amount } = value;
    if (typeof amount !== 'number' || !Number.isSafeInteger(amount) || amount < 0) fail(`${where}.amount`);
    return { code, type, amount };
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
  if (typeof updatedAt !== 'string' || !ISO_DATE.test(updatedAt)) fail('updatedAt');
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
