// Hàm tính thuần của So giá đơn vị (US-28). Không đọc cấu hình, giờ máy hay kho lưu; mọi số đi vào qua tham số.
import { roundMoney } from '@/core/money';

/** Đơn vị nhập. `cai`: số cái, số gói. */
export const units = ['ml', 'l', 'g', 'kg', 'cai'] as const;
export type Unit = (typeof units)[number];

/** Loại đơn vị: chỉ so được các gói cùng loại (AC 2). */
export type Dimension = 'volume' | 'mass' | 'count';

/** Đơn vị chuẩn của mỗi loại và hệ số đổi từ đơn vị nhập sang đơn vị chuẩn. */
const UNIT_INFO: Readonly<Record<Unit, { dimension: Dimension; base: BaseUnit; factor: number }>> = {
  ml: { dimension: 'volume', base: 'ml', factor: 1 },
  l: { dimension: 'volume', base: 'ml', factor: 1000 },
  g: { dimension: 'mass', base: 'g', factor: 1 },
  kg: { dimension: 'mass', base: 'g', factor: 1000 },
  cai: { dimension: 'count', base: 'cai', factor: 1 },
};

export type BaseUnit = 'ml' | 'g' | 'cai';

/** Giá đơn vị tính trên mỗi 100 ml, 100 g hoặc 1 cái. */
const BASIS_SIZE: Readonly<Record<BaseUnit, number>> = { ml: 100, g: 100, cai: 1 };

export function dimensionOf(unit: Unit): Dimension {
  return UNIT_INFO[unit].dimension;
}

export type SoGiaOption = {
  /** Giá cả gói, số nguyên đồng. */
  price: number;
  /** Lượng trong gói theo `unit`, có thể có phần lẻ (`1,5` l), tối đa ba chữ số thập phân. */
  amount: number;
  unit: Unit;
};

export type SoGiaInput = { options: readonly SoGiaOption[] };

export type OptionResult = {
  /** Giá mỗi `basis`, làm tròn đến 1 đ. `null` khi gói chưa đủ giá và lượng, hoặc khi các gói khác loại. */
  unitPrice: number | null;
  /** Hạng từ 1 (rẻ nhất). Các gói bằng giá đơn vị cùng hạng. `null` khi chưa xếp hạng. */
  rank: number | null;
};

export type SoGiaResult = {
  /** Đơn vị chuẩn để so: mỗi 100 ml, 100 g hoặc 1 cái. `null` khi chưa có gói hợp lệ hoặc khác loại. */
  basis: { unit: BaseUnit; size: number } | null;
  /** Các gói hợp lệ không cùng loại đơn vị: không so (AC 2). */
  mismatch: boolean;
  options: OptionResult[];
  /** Chỉ số các gói hợp lệ, từ rẻ đến đắt. Rỗng khi chưa đủ hai gói hợp lệ. */
  ranking: number[];
  /** Gói rẻ nhất rẻ ngang gói rẻ nhì (chênh làm tròn ra 0%): ghi "Bằng nhau" (AC 3). */
  tied: boolean;
  /** Gói rẻ nhất. `null` khi chưa xếp hạng hoặc bằng nhau. */
  cheaperIndex: number | null;
  /** Gói rẻ nhì, gói được so với gói rẻ nhất. */
  runnerUpIndex: number | null;
  /** Gói rẻ nhất rẻ hơn gói rẻ nhì bao nhiêu phần trăm giá đơn vị của gói rẻ nhì, một chữ số thập phân (8.1 = 8,1%). */
  cheaperByPercent: number | null;
  /** Chênh giá mỗi `basis` giữa hai số đang hiện của gói rẻ nhì và gói rẻ nhất. */
  savingPerBasis: number | null;
};

type Valid = { index: number; price: bigint; thousandths: bigint };

/** Lượng ra phần nghìn của đơn vị chuẩn, số nguyên, để so giá đơn vị bằng nhân chéo không sai số. */
function baseThousandths(option: SoGiaOption): bigint {
  return BigInt(Math.round(option.amount * 1000)) * BigInt(UNIT_INFO[option.unit].factor);
}

function isValid(option: SoGiaOption): boolean {
  return Number.isSafeInteger(option.price) && option.price > 0 && Number.isFinite(option.amount) && Math.round(option.amount * 1000) > 0;
}

/** So `a.price / a.thousandths` với `b.price / b.thousandths` bằng nhân chéo. */
function compare(a: Valid, b: Valid): number {
  const left = a.price * b.thousandths;
  const right = b.price * a.thousandths;
  return left < right ? -1 : left > right ? 1 : 0;
}

/** `1 - cheap / dear` theo giá đơn vị, ra phần trăm một chữ số thập phân, làm tròn nửa lên. */
function cheaperPercent(cheap: Valid, dear: Valid): number {
  const whole = dear.price * cheap.thousandths;
  const part = whole - cheap.price * dear.thousandths;
  const tenths = (part * 2000n + whole) / (2n * whole);
  return Number(tenths) / 10;
}

export function calcSoGia({ options }: SoGiaInput): SoGiaResult {
  const empty: SoGiaResult = {
    basis: null,
    mismatch: false,
    options: options.map(() => ({ unitPrice: null, rank: null })),
    ranking: [],
    tied: false,
    cheaperIndex: null,
    runnerUpIndex: null,
    cheaperByPercent: null,
    savingPerBasis: null,
  };
  const validIndexes = options.flatMap((option, index) => (isValid(option) ? [index] : []));
  const first = validIndexes[0] === undefined ? undefined : options[validIndexes[0]];
  if (!first) return empty;
  const dimension = dimensionOf(first.unit);
  if (validIndexes.some((index) => options[index] && dimensionOf(options[index].unit) !== dimension)) return { ...empty, mismatch: true };

  const base = UNIT_INFO[first.unit].base;
  const basis = { unit: base, size: BASIS_SIZE[base] };
  const valid: Valid[] = validIndexes.flatMap((index) => {
    const option = options[index];
    return option ? [{ index, price: BigInt(option.price), thousandths: baseThousandths(option) }] : [];
  });
  const unitPrices = new Map(
    valid.map((v) => [v.index, roundMoney((Number(v.price) * basis.size * 1000) / Number(v.thousandths))] as const),
  );
  const withPrices: SoGiaResult = {
    ...empty,
    basis,
    options: options.map((_, index) => ({ unitPrice: unitPrices.get(index) ?? null, rank: null })),
  };
  if (valid.length < 2) return withPrices;

  const sorted = [...valid].sort((a, b) => compare(a, b) || a.index - b.index);
  const ranks = new Map<number, number>();
  sorted.forEach((v, position) => {
    const previous = sorted[position - 1];
    ranks.set(v.index, previous && compare(previous, v) === 0 ? (ranks.get(previous.index) ?? position + 1) : position + 1);
  });
  const [best, second] = sorted;
  if (!best || !second) return withPrices;
  const percent = cheaperPercent(best, second);
  const tied = percent === 0;
  const bestPrice = unitPrices.get(best.index) ?? 0;
  const secondPrice = unitPrices.get(second.index) ?? 0;
  return {
    ...withPrices,
    options: options.map((_, index) => ({ unitPrice: unitPrices.get(index) ?? null, rank: ranks.get(index) ?? null })),
    ranking: sorted.map((v) => v.index),
    tied,
    cheaperIndex: tied ? null : best.index,
    runnerUpIndex: tied ? null : second.index,
    cheaperByPercent: tied ? null : percent,
    savingPerBasis: tied ? null : secondPrice - bestPrice,
  };
}
