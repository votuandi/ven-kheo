// Hàm tính thuần của Giá handmade (US-07). Không đọc kho vật tư, cài đặt hay giờ máy; mọi số đi vào qua tham số.
import { percentOneDecimal, roundMoney } from '@/core/money';

/** Đơn vị lượng hỗ trợ (AC 4). `cai` là "cái". */
export const UNITS = ['g', 'kg', 'ml', 'l', 'cai', 'm'] as const;
export type Unit = (typeof UNITS)[number];

/** Đơn vị gốc của mỗi loại và hệ số quy về đơn vị gốc. Chỉ g–kg và ml–l đổi được cho nhau. */
const UNIT_BASE: Record<Unit, { kind: 'mass' | 'volume' | 'count' | 'length'; factor: number }> = {
  g: { kind: 'mass', factor: 1 },
  kg: { kind: 'mass', factor: 1000 },
  ml: { kind: 'volume', factor: 1 },
  l: { kind: 'volume', factor: 1000 },
  cai: { kind: 'count', factor: 1 },
  m: { kind: 'length', factor: 1 },
};

export function isUnit(value: unknown): value is Unit {
  return typeof value === 'string' && (UNITS as readonly string[]).includes(value);
}

/** Các đơn vị dùng được cùng `unit` trong một dòng, theo thứ tự của `UNITS`. */
export function compatibleUnits(unit: Unit): Unit[] {
  return UNITS.filter((other) => UNIT_BASE[other].kind === UNIT_BASE[unit].kind);
}

export type MaterialLineInput = {
  /** Giá mua cả gói, số nguyên đồng. */
  packPrice: number;
  /** Lượng trong gói, có thể có phần thập phân (0,5 kg). */
  packSize: number;
  packUnit: Unit;
  /** Lượng dùng cho một sản phẩm. */
  used: number;
  usedUnit: Unit;
};

export type MaterialLineResult =
  | { lineCost: number; error: null }
  /** `UNIT_MISMATCH`: trộn đơn vị khác loại (g với ml). `EMPTY_PACK`: lượng trong gói bằng 0. */
  | { lineCost: null; error: 'UNIT_MISMATCH' | 'EMPTY_PACK' };

/** Lượng quy về phần nghìn của đơn vị gốc, số nguyên, để phép chia không dính sai số số thực. */
const toMilliBase = (amount: number, unit: Unit) => Math.round(amount * UNIT_BASE[unit].factor * 1000);

/** Chi phí một dòng = giá gói × lượng dùng ÷ lượng trong gói, làm tròn đến 1 đ gần nhất (AC 3). */
export function calcMaterialLine({ packPrice, packSize, packUnit, used, usedUnit }: MaterialLineInput): MaterialLineResult {
  if (UNIT_BASE[packUnit].kind !== UNIT_BASE[usedUnit].kind) return { lineCost: null, error: 'UNIT_MISMATCH' };
  const pack = toMilliBase(packSize, packUnit);
  if (pack <= 0) return { lineCost: null, error: 'EMPTY_PACK' };
  return { lineCost: roundMoney((packPrice * toMilliBase(used, usedUnit)) / pack), error: null };
}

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
