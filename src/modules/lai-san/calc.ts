// Hàm tính thuần của Lãi sàn (US-03). Mức phí đi vào qua tham số; không đọc bảng phí, cấu hình hay giờ máy.
import { percentOneDecimal, roundMoney } from '@/core/money';

/** Cơ sở tính phí phần trăm: giá bán, hay giá sau voucher shop chịu. Thuộc tính của từng loại phí trong bảng phí. */
export type PercentFeeBase = 'price' | 'afterVoucher';

export type PercentFee = {
  code: string;
  type: 'percent';
  /** Tỷ lệ thập phân, 0.04 = 4% */
  rate: number;
  base: PercentFeeBase;
  /** Mức trần mỗi đơn, số nguyên đồng; phí sau làm tròn không vượt mức này. */
  cap?: number;
};
export type FixedFee = { code: string; type: 'fixed'; /** Số nguyên đồng mỗi đơn */ amount: number };
export type FeeItem = PercentFee | FixedFee;

/** Tiền là số nguyên đồng. Trường tùy chọn bỏ trống tính là 0. */
export type LaiSanInput = {
  price: number;
  cost: number;
  voucher?: number;
  adsPerOrder?: number;
  packaging?: number;
  fees: readonly FeeItem[];
};

export type FeeLine = { code: string; amount: number };

export type LaiSanResult = {
  /** Từng khoản phí sàn theo thứ tự bảng phí, đã làm tròn đến 1 đ. */
  feeLines: FeeLine[];
  /** Tổng các khoản phí sàn đã làm tròn. */
  feeTotal: number;
  /** Giá vốn + phí sàn + voucher + quảng cáo + đóng gói. */
  totalCost: number;
  /** Giá bán − tổng chi phí. Luôn bằng `price − totalCost`. */
  profit: number;
  /** Biên lãi theo phần trăm, một chữ số thập phân (24.7 = 24,7%). `null` khi giá bán bằng 0. */
  marginPercent: number | null;
  /** Lãi âm. */
  isLoss: boolean;
};

function feeAmount(fee: FeeItem, price: number, voucher: number): number {
  if (fee.type === 'fixed') return fee.amount;
  const base = fee.base === 'afterVoucher' ? Math.max(0, price - voucher) : price;
  const amount = roundMoney(fee.rate * base);
  return fee.cap === undefined ? amount : Math.min(amount, fee.cap);
}

/** Lãi mỗi đơn khi bán trên sàn: lãi = giá bán − giá vốn − phí sàn − voucher − quảng cáo − đóng gói. */
export function calcLaiSan(input: LaiSanInput): LaiSanResult {
  const { price, cost, voucher = 0, adsPerOrder = 0, packaging = 0, fees } = input;

  const feeLines = fees.map((fee) => ({ code: fee.code, amount: feeAmount(fee, price, voucher) }));
  const feeTotal = feeLines.reduce((sum, line) => sum + line.amount, 0);
  const totalCost = cost + feeTotal + voucher + adsPerOrder + packaging;
  const profit = price - totalCost;

  return {
    feeLines,
    feeTotal,
    totalCost,
    profit: profit === 0 ? 0 : profit,
    marginPercent: percentOneDecimal(profit, price),
    isLoss: profit < 0,
  };
}

// ---------------------------------------------------------------------------------------------------------
// Tính ngược giá bán (US-04).

/** Bội số làm tròn lên của giá gợi ý. */
const SUGGESTED_STEP = 1000;
/** Số lần nâng giá thêm một bậc tối đa khi làm tròn phí từng dòng làm lãi hụt mục tiêu vài đồng. */
const MAX_BUMPS = 1000;

/** Mục tiêu: biên lãi theo phần trăm giá bán (tỷ lệ thập phân, 0.3 = 30%), hoặc số tiền lãi mỗi đơn. */
export type ReverseTarget = { targetMargin: number; targetProfit?: undefined } | { targetProfit: number; targetMargin?: undefined };

export type TinhNguocInput = {
  /** Chi phí cố định mỗi đơn: giá vốn, phí cố định của sàn, voucher, quảng cáo, đóng gói. Số nguyên đồng. */
  fixedCost: number;
  /** Tổng phí phần trăm theo giá bán, tỷ lệ thập phân. */
  percentFees: number;
} & ReverseTarget;

export type TinhNguocResult =
  | {
      ok: true;
      /** Giá đúng theo công thức, làm tròn đến 1 đ, chỉ để hiện "đã làm tròn lên từ". */
      rawPrice: number;
      /** Giá gợi ý, làm tròn lên bội số 1.000 đ. */
      suggestedPrice: number;
      /** Lãi thực tế ở giá gợi ý. */
      profit: number;
      /** Biên lãi thực tế ở giá gợi ý, một chữ số thập phân (30.2 = 30,2%). */
      marginPercent: number | null;
    }
  | { ok: false; error: 'NO_PRICE' };

function meetsTarget(profit: number, price: number, target: ReverseTarget): boolean {
  // Biên lãi so bằng phép nhân, có sai số số thực rất nhỏ cho trường hợp vừa đúng mục tiêu.
  if (target.targetMargin !== undefined) return profit >= target.targetMargin * price - 1e-6;
  return profit >= target.targetProfit;
}

/** Giá đúng theo công thức (số thực), hoặc `null` khi không có giá nào đạt mục tiêu. */
function exactPrice({ fixedCost, percentFees, ...target }: TinhNguocInput): number | null {
  const denominator = 1 - percentFees - (target.targetMargin ?? 0);
  if (denominator <= 1e-9) return null;
  const price = (fixedCost + (target.targetProfit ?? 0)) / denominator;
  // Giá vượt số nguyên an toàn coi như không có nghiệm.
  if (!Number.isFinite(price) || price > Number.MAX_SAFE_INTEGER / 4) return null;
  return Math.max(0, price);
}

/**
 * Giá nhỏ nhất (bội số 1.000 đ, không thấp hơn `start`) mà `profitAt` đạt mục tiêu. Bắt đầu từ giá công thức
 * làm tròn lên; chỉ nâng thêm khi làm tròn phí từng dòng làm lãi hụt vài đồng.
 */
function bumpUntilMet(start: number, target: ReverseTarget, profitAt: (price: number) => number): number {
  let price = start;
  for (let i = 0; i < MAX_BUMPS && !meetsTarget(profitAt(price), price, target); i += 1) price += SUGGESTED_STEP;
  return price;
}

/**
 * Tính ngược giá bán từ mục tiêu lãi. Theo biên lãi: giá = chi phí cố định ÷ (1 − phí phần trăm − biên lãi).
 * Theo số tiền: giá = (chi phí cố định + lãi) ÷ (1 − phí phần trăm). Giá gợi ý làm tròn lên bội số 1.000 đ,
 * nên lãi thực tế không thấp hơn mục tiêu.
 */
export function calcTinhNguoc(input: TinhNguocInput): TinhNguocResult {
  const exact = exactPrice(input);
  if (exact === null) return { ok: false, error: 'NO_PRICE' };
  const profitAt = (price: number) => price - input.fixedCost - roundMoney(input.percentFees * price);
  const suggestedPrice = bumpUntilMet(roundMoney(exact, { step: SUGGESTED_STEP, mode: 'up' }), input, profitAt);
  const profit = profitAt(suggestedPrice);
  return {
    ok: true,
    rawPrice: roundMoney(exact),
    suggestedPrice,
    profit: profit === 0 ? 0 : profit,
    marginPercent: percentOneDecimal(profit, suggestedPrice),
  };
}

/** Chi phí đã nhập ở màn Lãi sàn, chưa có giá bán. */
export type LaiSanCosts = Omit<LaiSanInput, 'price'>;

export type ReverseLaiSanResult = (TinhNguocResult & { ok: true }) | { ok: false; error: 'NO_PRICE' };

/** Tổng tỷ lệ thập phân, bỏ sai số số thực của phép cộng (0.04 + 0.06 = 0.1). */
function sumRates(rates: readonly number[]): number {
  return Math.round(rates.reduce((sum, rate) => sum + rate, 0) * 1e9) / 1e9;
}

/**
 * Tính ngược từ chi phí của màn Lãi sàn. Chi phí cố định và tổng phí phần trăm lấy theo công thức của story
 * (mọi phí phần trăm coi như tính trên giá bán, chưa trừ mức trần): ước lượng này không thấp hơn phí thật,
 * nên giá gợi ý luôn đủ lãi. Lãi và biên lãi trả về tính bằng hàm tính xuôi `calcLaiSan`, để khớp đúng con số
 * màn Lãi sàn sẽ hiện khi dùng giá này.
 */
export function reverseLaiSan(costs: LaiSanCosts, target: ReverseTarget): ReverseLaiSanResult & { fixedCost: number; percentFees: number } {
  const { cost, voucher = 0, adsPerOrder = 0, packaging = 0, fees } = costs;
  const fixedFees = fees.reduce((sum, fee) => sum + (fee.type === 'fixed' ? fee.amount : 0), 0);
  const fixedCost = cost + fixedFees + voucher + adsPerOrder + packaging;
  const percentFees = sumRates(fees.flatMap((fee) => (fee.type === 'percent' ? [fee.rate] : [])));

  const simple = calcTinhNguoc({ fixedCost, percentFees, ...target });
  if (!simple.ok) return { ...simple, fixedCost, percentFees };

  const forwardAt = (price: number) => calcLaiSan({ ...costs, price });
  const suggestedPrice = bumpUntilMet(simple.suggestedPrice, target, (price) => forwardAt(price).profit);
  const forward = forwardAt(suggestedPrice);
  return {
    ok: true,
    fixedCost,
    percentFees,
    rawPrice: simple.rawPrice,
    suggestedPrice,
    profit: forward.profit,
    marginPercent: forward.marginPercent,
  };
}
