// Hàm tính thuần của Giá handmade (US-07). Không đọc kho vật tư, cài đặt hay giờ máy; mọi số đi vào qua tham số.
import { percentOneDecimal, roundMoney } from '@/core/money';

// Đơn vị và chi phí một dòng vật tư dùng chung với Giá vốn món (US-13), nằm ở src/core/materials.ts.
export { calcMaterialLine, compatibleUnits, isUnit, UNITS, type MaterialLineInput, type MaterialLineResult, type Unit } from '@/core/materials';

export type GiaHandmadeInput = {
  /** Chi phí từng dòng vật tư cho một sản phẩm, số nguyên đồng. */
  materials: readonly number[];
  laborMinutes: number;
  laborRatePerHour: number;
  /** Chi phí chung tính trên vật tư cộng công, tỷ lệ thập phân (0,1 = 10%). */
  overheadRate: number;
  wholesaleFactor: number;
  retailFactor: number;
};

export type GiaHandmadeResult = {
  materialTotal: number;
  /** Số phút × giá công mỗi giờ ÷ 60, làm tròn đến 1 đ. */
  labor: number;
  /** (Vật tư + công) × phần trăm chi phí chung, làm tròn đến 1 đ. */
  overhead: number;
  /** Giá vốn một sản phẩm = vật tư + công + chi phí chung. */
  unitCost: number;
  /** Giá vốn × hệ số, làm tròn đến 1.000 đ gần nhất. */
  wholesalePrice: number;
  retailPrice: number;
  wholesaleProfit: number;
  /** Lãi trên giá bán, phần trăm một chữ số thập phân; `null` khi giá bằng 0. */
  wholesaleMarginPercent: number | null;
  retailProfit: number;
  retailMarginPercent: number | null;
};

/** Bước làm tròn giá sỉ và giá lẻ. */
const PRICE_STEP = 1000;

export function calcGiaHandmade(input: GiaHandmadeInput): GiaHandmadeResult {
  const materialTotal = input.materials.reduce((sum, cost) => sum + cost, 0);
  const labor = roundMoney((input.laborMinutes * input.laborRatePerHour) / 60);
  const overhead = roundMoney((materialTotal + labor) * input.overheadRate);
  const unitCost = materialTotal + labor + overhead;
  const wholesalePrice = roundMoney(unitCost * input.wholesaleFactor, { step: PRICE_STEP });
  const retailPrice = roundMoney(unitCost * input.retailFactor, { step: PRICE_STEP });
  const wholesaleProfit = wholesalePrice - unitCost;
  const retailProfit = retailPrice - unitCost;
  return {
    materialTotal,
    labor,
    overhead,
    unitCost,
    wholesalePrice,
    retailPrice,
    wholesaleProfit,
    wholesaleMarginPercent: percentOneDecimal(wholesaleProfit, wholesalePrice),
    retailProfit,
    retailMarginPercent: percentOneDecimal(retailProfit, retailPrice),
  };
}
