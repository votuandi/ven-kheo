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
  /** Định mức vật tư của Dự toán sửa nhà (US-19). Bản tải về thiếu hoặc sai mục này thì dùng bản đóng gói sẵn. */
  construction?: ConstructionNorms;
  /** Hệ số mặc định của Lương ca (US-20). Bản tải về thiếu hoặc sai mục này thì dùng bản đóng gói sẵn. */
  shiftPay?: ShiftPayFactors;
  /** Tham số Lương gross/net (US-21). Bản tải về thiếu hoặc sai mục này thì dùng bản đóng gói sẵn. */
  salaryTax?: SalaryTaxParams;
  /** Thông số mặc định của Tài xế công nghệ (US-22). Bản tải về thiếu hoặc sai mục này thì dùng bản đóng gói sẵn. */
  driver?: DriverDefaults;
};

/**
 * Thông số mặc định của Tài xế công nghệ (US-22), người dùng sửa được: mức chiết khấu gợi ý khi thêm app (tỷ lệ
 * thập phân), lít xăng mỗi 100 km, giá xăng mỗi lít và khấu hao, bảo dưỡng mỗi km (số nguyên đồng). `sample: true` là
 * số minh họa.
 */
export type DriverDefaults = {
  sample: boolean;
  commissionRate: number;
  litersPer100Km: number;
  fuelPrice: number;
  costPerKm: number;
};

/**
 * Tham số Lương gross/net (US-21): mức đóng bảo hiểm, mức trần, giảm trừ gia cảnh, biểu thuế theo tháng. Tỷ lệ dạng
 * thập phân, tiền là số nguyên đồng. `sample: true` là giả định minh họa chưa đối chiếu văn bản hiện hành.
 */
export type SalaryTaxParams = {
  sample: boolean;
  /** Ngày bộ tham số có hiệu lực, `YYYY-MM-DD`. */
  effectiveFrom: string;
  /** Mức lương đóng BHXH tối thiểu (mặc định lương tối thiểu vùng I từ 01/01/2026: 5.310.000 đ). */
  minimumInsuranceBase: number;
  insurance: readonly { code: string; employeeRate: number; employerRate: number; cap: number }[];
  personalDeduction: number;
  dependantDeduction: number;
  /** Tăng dần; bậc cuối có `upTo: null`. */
  brackets: readonly { upTo: number | null; rate: number }[];
};

/**
 * Hệ số mặc định của Lương ca (US-20), tỷ lệ dạng thập phân: 1.5 = 150%. `nightExtra` là phần cộng thêm cho giờ
 * làm đêm. Người dùng sửa được; `sample: true` là số minh họa chưa đối chiếu văn bản pháp luật hiện hành.
 */
export type ShiftPayFactors = {
  sample: boolean;
  overtimeWeekday: number;
  overtimeRestDay: number;
  overtimeHoliday: number;
  nightExtra: number;
};

/** Định mức mặc định của Dự toán sửa nhà (US-19). Tỷ lệ dạng thập phân. Người dùng sửa được trên màn tính. */
export type ConstructionNorms = {
  /** Hao hụt cắt gạch lát nền. */
  floorTileWaste: number;
  /** Hao hụt cắt gạch ốp tường. */
  wallTileWaste: number;
  /** Số m² một lít sơn phủ được cho một lớp. */
  paintCoverageM2PerLitre: number;
  /** Hao hụt bê tông. */
  concreteWaste: number;
  /** Cấp phối cho 1 m³ bê tông. */
  cementKgPerM3: number;
  sandM3PerM3: number;
  stoneM3PerM3: number;
  /** Khối lượng một bao xi măng, kg. */
  cementBagKg: number;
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

const RATE_NORMS = ['floorTileWaste', 'wallTileWaste', 'concreteWaste'] as const;
const AMOUNT_NORMS = ['paintCoverageM2PerLitre', 'cementKgPerM3', 'sandM3PerM3', 'stoneM3PerM3', 'cementBagKg'] as const;

/** Đọc mục định mức; thiếu hoặc sai một số thì trả `undefined` để app dùng định mức đóng gói sẵn. */
export function parseConstructionNorms(value: unknown): ConstructionNorms | undefined {
  if (!isRecord(value)) return undefined;
  const norms: Partial<Record<keyof ConstructionNorms, number>> = {};
  for (const key of RATE_NORMS) {
    const rate = value[key];
    if (typeof rate !== 'number' || !Number.isFinite(rate) || rate < 0 || rate >= 1) return undefined;
    norms[key] = rate;
  }
  for (const key of AMOUNT_NORMS) {
    const amount = value[key];
    if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) return undefined;
    norms[key] = amount;
  }
  return norms as ConstructionNorms;
}

const SHIFT_FACTORS = ['overtimeWeekday', 'overtimeRestDay', 'overtimeHoliday', 'nightExtra'] as const;

/** Đọc mục hệ số Lương ca; thiếu hoặc sai một số thì trả `undefined` để app dùng hệ số đóng gói sẵn. */
export function parseShiftPayFactors(value: unknown): ShiftPayFactors | undefined {
  if (!isRecord(value)) return undefined;
  const factors: Partial<Record<(typeof SHIFT_FACTORS)[number], number>> = {};
  for (const key of SHIFT_FACTORS) {
    const factor = value[key];
    if (typeof factor !== 'number' || !Number.isFinite(factor) || factor < 0 || factor > 10) return undefined;
    factors[key] = factor;
  }
  return { sample: value.sample === true, ...(factors as Omit<ShiftPayFactors, 'sample'>) };
}

function isRate(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value < 1;
}

/** Đọc mục tham số Lương gross/net; sai một chỗ thì trả `undefined` để app dùng bộ đóng gói sẵn. */
export function parseSalaryTaxParams(value: unknown): SalaryTaxParams | undefined {
  if (!isRecord(value)) return undefined;
  const { effectiveFrom, insurance, personalDeduction, dependantDeduction, brackets, minimumInsuranceBase } = value;
  if (!isIsoDate(effectiveFrom) || !isMoneyAmount(personalDeduction) || !isMoneyAmount(dependantDeduction)) return undefined;
  const minBase = isMoneyAmount(minimumInsuranceBase) && minimumInsuranceBase > 0 ? minimumInsuranceBase : 5310000;
  if (!Array.isArray(insurance) || insurance.length === 0 || !Array.isArray(brackets) || brackets.length === 0) return undefined;
  const parts: SalaryTaxParams['insurance'][number][] = [];
  for (const part of insurance) {
    if (!isRecord(part)) return undefined;
    const { code, employeeRate, employerRate, cap } = part;
    if (typeof code !== 'string' || !CODE.test(code) || !isRate(employeeRate) || !isRate(employerRate) || !isMoneyAmount(cap) || cap === 0) return undefined;
    parts.push({ code, employeeRate, employerRate, cap });
  }
  if (new Set(parts.map((p) => p.code)).size !== parts.length) return undefined;
  const steps: SalaryTaxParams['brackets'][number][] = [];
  let lower = 0;
  for (const [index, step] of brackets.entries()) {
    if (!isRecord(step) || !isRate(step.rate)) return undefined;
    const last = index === brackets.length - 1;
    // Chỉ bậc cuối không có trần; các bậc khác tăng dần.
    if (last ? step.upTo !== null : !isMoneyAmount(step.upTo) || step.upTo <= lower) return undefined;
    const upTo = last ? null : (step.upTo as number);
    steps.push({ upTo, rate: step.rate });
    if (upTo !== null) lower = upTo;
  }
  return { sample: value.sample === true, effectiveFrom, minimumInsuranceBase: minBase, insurance: parts, personalDeduction, dependantDeduction, brackets: steps };
}

/** Đọc mục thông số Tài xế công nghệ; thiếu hoặc sai một số thì trả `undefined` để app dùng bản đóng gói sẵn. */
export function parseDriverDefaults(value: unknown): DriverDefaults | undefined {
  if (!isRecord(value)) return undefined;
  const { commissionRate, litersPer100Km, fuelPrice, costPerKm } = value;
  if (typeof commissionRate !== 'number' || !Number.isFinite(commissionRate) || commissionRate < 0 || commissionRate >= 1) return undefined;
  if (typeof litersPer100Km !== 'number' || !Number.isFinite(litersPer100Km) || litersPer100Km < 0 || litersPer100Km > 100) return undefined;
  for (const money of [fuelPrice, costPerKm]) if (typeof money !== 'number' || !Number.isSafeInteger(money) || money < 0) return undefined;
  return { sample: value.sample === true, commissionRate, litersPer100Km, fuelPrice: fuelPrice as number, costPerKm: costPerKm as number };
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
  const table: FeeTable = { version, sample, updatedAt, platforms: parsed };
  const construction = parseConstructionNorms(value.construction);
  if (construction) table.construction = construction;
  const shiftPay = parseShiftPayFactors(value.shiftPay);
  if (shiftPay) table.shiftPay = shiftPay;
  const salaryTax = parseSalaryTaxParams(value.salaryTax);
  if (salaryTax) table.salaryTax = salaryTax;
  const driver = parseDriverDefaults(value.driver);
  if (driver) table.driver = driver;
  return table;
}

/** Bảng phí đóng gói sẵn, dùng khi mất mạng hoặc chưa tải bản mới. */
export const bundledFeeTable: FeeTable = parseFeeTable(bundled);

const bundledNorms = bundledFeeTable.construction;
if (!bundledNorms) throw new Error('Bảng phí đóng gói sẵn thiếu định mức dự toán');

/** Định mức đóng gói sẵn, dùng khi bản tải về không có mục định mức. */
export const bundledConstructionNorms: ConstructionNorms = bundledNorms;

/** Định mức đang dùng của một bảng phí. */
export function constructionNormsOf(table: FeeTable): ConstructionNorms {
  return table.construction ?? bundledConstructionNorms;
}

const bundledShift = bundledFeeTable.shiftPay;
if (!bundledShift) throw new Error('Bảng phí đóng gói sẵn thiếu hệ số Lương ca');

/** Hệ số Lương ca đóng gói sẵn, dùng khi bản tải về không có mục này. */
export const bundledShiftPayFactors: ShiftPayFactors = bundledShift;

/** Hệ số Lương ca mặc định của một bảng phí. */
export function shiftPayFactorsOf(table: FeeTable): ShiftPayFactors {
  return table.shiftPay ?? bundledShiftPayFactors;
}

const bundledSalary = bundledFeeTable.salaryTax;
if (!bundledSalary) throw new Error('Bảng phí đóng gói sẵn thiếu tham số Lương gross/net');

/** Tham số Lương gross/net đóng gói sẵn, dùng khi bản tải về không có mục này. */
export const bundledSalaryTaxParams: SalaryTaxParams = bundledSalary;

/** Tham số Lương gross/net đang dùng của một bảng phí. */
export function salaryTaxParamsOf(table: FeeTable): SalaryTaxParams {
  return table.salaryTax ?? bundledSalaryTaxParams;
}

const bundledDriver = bundledFeeTable.driver;
if (!bundledDriver) throw new Error('Bảng phí đóng gói sẵn thiếu thông số Tài xế công nghệ');

/** Thông số Tài xế công nghệ đóng gói sẵn, dùng khi bản tải về không có mục này. */
export const bundledDriverDefaults: DriverDefaults = bundledDriver;

/** Thông số Tài xế công nghệ mặc định của một bảng phí. */
export function driverDefaultsOf(table: FeeTable): DriverDefaults {
  return table.driver ?? bundledDriverDefaults;
}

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
