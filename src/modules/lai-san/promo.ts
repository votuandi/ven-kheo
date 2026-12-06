// Giá và chi phí của Lãi sàn chuyển sang Khuyến mãi (US-05, AC 6) qua tham số điều hướng, không import module kia.
import type { CostsHandoff } from '@/core/handoff';

import type { LaiSanInput } from './calc';

/** Tổng tỷ lệ thập phân, bỏ sai số số thực của phép cộng (0.04 + 0.06 = 0.1). */
const sumRates = (rates: readonly number[]) => Math.round(rates.reduce((sum, rate) => sum + rate, 0) * 1e9) / 1e9;

/**
 * Quy chi phí Lãi sàn về dạng Khuyến mãi dùng: mọi phí phần trăm cộng thành một tỷ lệ trên giá bán, phí cố
 * định của sàn cộng voucher shop chịu thành một khoản mỗi đơn (như cách tính ngược ở US-04).
 */
export function promoHandoff(input: LaiSanInput, platform?: string, name?: string): CostsHandoff {
  const { price, cost, voucher = 0, adsPerOrder = 0, packaging = 0, fees } = input;
  const fixedFees = fees.reduce((sum, fee) => sum + (fee.type === 'fixed' ? fee.amount : 0), 0);
  return {
    ...(name ? { name } : {}),
    ...(platform ? { platform } : {}),
    price,
    cost,
    percentFees: sumRates(fees.flatMap((fee) => (fee.type === 'percent' ? [fee.rate] : []))),
    fixedFee: fixedFees + voucher,
    adsPerOrder,
    packaging,
  };
}
