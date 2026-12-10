// Hàm tính thuần của Giá vốn món (US-13). Không đọc kho nguyên liệu, cài đặt hay giờ máy; mọi số đi vào qua
// tham số. Chi phí từng dòng nguyên liệu tính bằng `calcMaterialLine` của src/core/materials.ts.
import { percentOneDecimal, roundMoney } from '@/core/money';

export type GiaVonMonInput = {
  /** Chi phí từng dòng nguyên liệu (kể cả món làm thành phần) cho một phần, số nguyên đồng. */
  ingredients: readonly number[];
  /** Hao hụt tính trên nguyên liệu, tỷ lệ thập phân (0,05 = 5%). */
  wasteRate: number;
  /** Bao bì một phần (ly, nắp, ống hút), số nguyên đồng. */
  packaging: number;
  /** Giá bán tại quán; 0 khi chưa nhập. */
  price: number;
  /** Chiết khấu của app giao đồ ăn trên giá bán, tỷ lệ thập phân. */
  channelCommission: number;
  /** Tỷ lệ giá vốn mục tiêu trên giá bán, tỷ lệ thập phân. */
  targetCostRatio: number;
};

export type GiaVonMonResult = {
  ingredientTotal: number;
  /** Nguyên liệu × hao hụt, làm tròn đến 1 đ. */
  waste: number;
  /** Giá vốn một phần = nguyên liệu + hao hụt + bao bì. */
  unitCost: number;
  /** Giá vốn trên giá bán, phần trăm một chữ số thập phân; `null` khi chưa có giá bán. */
  costRatioPercent: number | null;
  /** Lãi gộp tại quán = giá bán − giá vốn. */
  grossProfit: number;
  /** Tiền quán nhận qua app = giá bán − chiết khấu (chiết khấu làm tròn đến 1 đ). */
  channelRevenue: number;
  grossProfitViaChannel: number;
  /** Giá vốn trên tiền nhận qua app; `null` khi tiền nhận bằng 0. */
  channelCostRatioPercent: number | null;
  /** Giá vốn ÷ tỷ lệ mục tiêu, làm tròn lên 1.000 đ; `null` khi chưa có tỷ lệ mục tiêu. */
  suggestedPrice: number | null;
};

/** Bước làm tròn giá bán gợi ý. */
const PRICE_STEP = 1000;

export function calcGiaVonMon(input: GiaVonMonInput): GiaVonMonResult {
  const ingredientTotal = input.ingredients.reduce((sum, cost) => sum + cost, 0);
  const waste = roundMoney(ingredientTotal * input.wasteRate);
  const unitCost = ingredientTotal + waste + input.packaging;
  const channelRevenue = input.price - roundMoney(input.price * input.channelCommission);
  // Làm tròn lên để bán đúng giá gợi ý thì tỷ lệ giá vốn không vượt mục tiêu.
  const suggestedPrice = input.targetCostRatio > 0 ? roundMoney(unitCost / input.targetCostRatio, { step: PRICE_STEP, mode: 'up' }) : null;
  return {
    ingredientTotal,
    waste,
    unitCost,
    costRatioPercent: percentOneDecimal(unitCost, input.price),
    grossProfit: input.price - unitCost,
    channelRevenue,
    grossProfitViaChannel: channelRevenue - unitCost,
    channelCostRatioPercent: percentOneDecimal(unitCost, channelRevenue),
    suggestedPrice,
  };
}
