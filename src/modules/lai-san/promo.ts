// Giá và chi phí của Lãi sàn chuyển sang Khuyến mãi (US-05, AC 6) qua tham số điều hướng, không import module kia.
import type { CostsHandoff } from '@/core/handoff';
import { roundMoney } from '@/core/money';

import { calcLaiSan, type LaiSanInput } from './calc';

/** Tổng tỷ lệ thập phân, bỏ sai số số thực của phép cộng (0.04 + 0.06 = 0.1). */
const sumRates = (rates: readonly number[]) => Math.round(rates.reduce((sum, rate) => sum + rate, 0) * 1e9) / 1e9;

/**
 * Quy chi phí Lãi sàn về dạng Khuyến mãi dùng: một tỷ lệ phí tính trên doanh thu sau giảm, cộng một khoản cố
 * định mỗi đơn. Phần tỷ lệ chỉ gồm các phí phần trăm thật sự đổi theo giá bán: phí đã chạm mức trần ở giá gốc
 * tính như phí cố định (giảm giá không làm phí vượt trần). Mọi phần còn lại (phí cố định của sàn, voucher shop
 * chịu, phần voucher được trừ khỏi cơ sở tính phí `afterVoucher`, sai khác làm tròn từng dòng) gộp vào khoản cố
 * định, để khi chưa giảm giá thì lãi bên Khuyến mãi đúng bằng lãi của Lãi sàn.
 */
export function promoHandoff(input: LaiSanInput, platform?: string, name?: string): CostsHandoff {
  const { price, cost, voucher = 0, adsPerOrder = 0, packaging = 0, fees } = input;
  const { feeLines, feeTotal } = calcLaiSan(input);
  const proportional = fees.flatMap((fee, index) => {
    if (fee.type !== 'percent') return [];
    const capped = fee.cap !== undefined && feeLines[index]?.amount === fee.cap && roundMoney(fee.rate * price) >= fee.cap;
    return capped ? [] : [fee.rate];
  });
  const percentFees = sumRates(proportional);
  const fixedFee = feeTotal + voucher - roundMoney(percentFees * price);
  return {
    ...(name ? { name } : {}),
    ...(platform ? { platform } : {}),
    price,
    cost,
    percentFees,
    fixedFee: Math.max(0, fixedFee),
    adsPerOrder,
    packaging,
  };
}
