// Hàm tính thuần của Quảng cáo (US-06). Không đọc cấu hình, giờ máy hay kho lưu; mọi số đi vào qua tham số.
import { roundMoney } from '@/core/money';

/** Tiền là số nguyên đồng. Trường không bắt buộc bỏ trống thì để `undefined`. */
export type QuangCaoInput = {
  /** Giá bán một đơn. */
  price: number;
  /** Lãi mỗi đơn trước khi trừ quảng cáo. */
  profitBeforeAds: number;
  /** Lãi mong muốn mỗi đơn sau quảng cáo. */
  targetProfit?: number;
  /** ROAS của chiến dịch đang chạy: doanh thu trên mỗi đồng quảng cáo. */
  runningRoas?: number;
  /** Ngân sách quảng cáo mỗi ngày. */
  dailyBudget?: number;
};

/** Lỗ, hòa vốn, có lãi nhưng chưa đạt mục tiêu, đạt mục tiêu, hoặc có lãi khi không đặt mục tiêu. */
export type CampaignStatus = 'LOSS' | 'BREAK_EVEN' | 'PROFIT_BELOW_TARGET' | 'PROFIT_AT_TARGET' | 'PROFIT';

export type QuangCaoResult = {
  /** Lãi trước quảng cáo từ 0 trở xuống: sản phẩm đã lỗ trước khi chạy quảng cáo (AC 6). */
  lossBeforeAds: boolean;
  /** Giá bán ÷ lãi trước quảng cáo, hai chữ số thập phân. `null` khi lỗ trước quảng cáo hoặc chưa có giá. */
  breakEvenRoas: number | null;
  /** Chi tối đa mỗi đơn trước khi lỗ: bằng lãi trước quảng cáo, không âm. */
  maxSpendPerOrder: number;
  /** Lãi mong muốn không thấp hơn lãi trước quảng cáo: không đạt được bằng quảng cáo trả tiền (AC 7). */
  targetUnreachable: boolean;
  targetSpendPerOrder: number | null;
  targetRoas: number | null;
  /** Giá bán ÷ ROAS đang chạy, làm tròn đến 1 đ. */
  actualSpendPerOrder: number | null;
  /** Lãi trước quảng cáo − chi thực tế. Âm là lỗ mỗi đơn. */
  profitAfterAds: number | null;
  /** Ngân sách ngày ÷ chi thực tế × lãi sau quảng cáo, làm tròn đến 1.000 đ ("khoảng"). */
  dailyProfitApprox: number | null;
  /** `null` khi chưa nhập ROAS đang chạy hoặc không tính được. */
  status: CampaignStatus | null;
};

/** Tỷ số làm tròn hai chữ số thập phân, nửa ra xa số 0 (AC 8). */
const ratio2 = (numerator: number, denominator: number) => roundMoney((numerator * 100) / denominator) / 100;

/** Bước làm tròn của lãi ước tính mỗi ngày: số "khoảng" nên tròn nghìn. */
const DAILY_STEP = 1000;

export function calcQuangCao(input: QuangCaoInput): QuangCaoResult {
  const { price, profitBeforeAds, targetProfit, runningRoas, dailyBudget } = input;
  const lossBeforeAds = profitBeforeAds <= 0;
  const empty: QuangCaoResult = {
    lossBeforeAds,
    breakEvenRoas: null,
    maxSpendPerOrder: Math.max(0, profitBeforeAds),
    targetUnreachable: false,
    targetSpendPerOrder: null,
    targetRoas: null,
    actualSpendPerOrder: null,
    profitAfterAds: null,
    dailyProfitApprox: null,
    status: null,
  };
  if (lossBeforeAds || price <= 0) return empty;

  const result: QuangCaoResult = { ...empty, breakEvenRoas: ratio2(price, profitBeforeAds) };

  const hasTarget = targetProfit !== undefined;
  if (hasTarget) {
    const targetSpend = profitBeforeAds - targetProfit;
    if (targetSpend <= 0) result.targetUnreachable = true;
    else {
      result.targetSpendPerOrder = targetSpend;
      result.targetRoas = ratio2(price, targetSpend);
    }
  }

  if (runningRoas === undefined || !(runningRoas > 0)) return result;
  const actualSpend = roundMoney(price / runningRoas);
  const profitAfterAds = profitBeforeAds - actualSpend;
  result.actualSpendPerOrder = actualSpend;
  result.profitAfterAds = profitAfterAds === 0 ? 0 : profitAfterAds;
  if (dailyBudget !== undefined && dailyBudget > 0 && actualSpend > 0) {
    result.dailyProfitApprox = roundMoney((dailyBudget * profitAfterAds) / actualSpend, { step: DAILY_STEP });
  }

  if (profitAfterAds < 0) result.status = 'LOSS';
  else if (profitAfterAds === 0) result.status = 'BREAK_EVEN';
  else if (!hasTarget) result.status = 'PROFIT';
  else result.status = profitAfterAds >= targetProfit ? 'PROFIT_AT_TARGET' : 'PROFIT_BELOW_TARGET';
  return result;
}
