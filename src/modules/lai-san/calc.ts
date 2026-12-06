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
