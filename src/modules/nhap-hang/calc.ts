// Hàm tính thuần của Nhập hàng (US-14). Không đọc cài đặt, tỷ giá đã nhớ hay giờ máy; mọi số đi vào qua tham số.
import { percentOneDecimal, roundMoney } from '@/core/money';

export type LotItem = {
  quantity: number;
  /** Giá mỗi sản phẩm bằng tệ, có thể có phần lẻ. */
  unitPriceCny: number;
  /** Cân nặng của cả dòng hàng (kg); chỉ dùng khi chia chi phí chung theo cân nặng. 0 là chưa nhập. */
  weightKg: number;
};

export type Dimensions = { length: number; width: number; height: number };

/** Cách chia chi phí chung cho các mặt hàng của lô (AC 4). */
export type Allocation = 'value' | 'weight';

export type NhapHangInput = {
  items: readonly LotItem[];
  /** Số đồng cho một tệ, số nguyên đồng. */
  exchangeRate: number;
  /** Phí mua hộ trên tiền hàng, tỷ lệ thập phân (0,03 = 3%). */
  buyingFeeRate: number;
  /** Vận chuyển nội địa Trung Quốc của cả lô, bằng tệ. */
  domesticShippingCny: number;
  /** Cân thật của cả lô (kg). */
  weightKg: number;
  /** Kích thước kiện hàng (cm); `null` khi không đo. */
  dimensionsCm: Dimensions | null;
  /** Cân quy đổi = dài × rộng × cao ÷ hệ số. */
  volumetricDivisor: number;
  /** Đơn giá vận chuyển về Việt Nam mỗi kg, số nguyên đồng. */
  shippingPerKg: number;
  /** Chi phí khác của cả lô (thuế, bốc xếp…), số nguyên đồng. */
  otherCosts: number;
  allocation: Allocation;
};

export type LotItemResult = {
  /** Tiền hàng của dòng = số lượng × giá tệ × tỷ giá, làm tròn đến 1 đ. */
  goods: number;
  /** Phần phí mua hộ của dòng, chia theo tiền hàng. */
  buyingFee: number;
  /** Phần chi phí chung (vận chuyển nội địa, về Việt Nam, chi phí khác) của dòng. */
  sharedCost: number;
  total: number;
  /** Tổng của dòng ÷ số lượng, làm tròn lên 100 đ; `null` khi chưa có số lượng hoặc chưa chia được. */
  unitCost: number | null;
  /** Giá tệ × tỷ giá của một sản phẩm, làm tròn đến 1 đ. */
  naiveUnitCost: number;
  /** Giá vốn trừ giá tệ × tỷ giá; `null` khi chưa có giá vốn. */
  extraPerUnit: number | null;
  /** Phần chênh trên giá tệ × tỷ giá, phần trăm một chữ số thập phân. */
  extraPercent: number | null;
};

export type NhapHangResult = {
  goods: number;
  buyingFee: number;
  domesticShipping: number;
  /** Cân quy đổi (kg), làm tròn lên 0,01 kg; `null` khi chưa đủ ba kích thước. */
  volumetricWeightKg: number | null;
  /** Cân quy đổi lớn hơn cân thật nên cước tính theo cân quy đổi (AC 3). */
  usesVolumetric: boolean;
  chargeableWeightKg: number;
  internationalShipping: number;
  otherCosts: number;
  total: number;
  /** Chia theo cân nặng mà có mặt hàng chưa nhập cân thì `false`, chưa ra giá vốn từng mặt hàng. */
  allocationReady: boolean;
  items: LotItemResult[];
};

/** Bước làm tròn giá vốn mỗi sản phẩm (AC 2). */
const UNIT_COST_STEP = 100;

/**
 * Chia `total` đồng theo tỷ trọng `shares`, ra số nguyên đồng có tổng đúng bằng `total` (phương pháp phần dư lớn
 * nhất; hòa thì dòng đứng trước nhận). Tổng tỷ trọng bằng 0 thì dòng đầu nhận hết.
 */
export function splitByShares(total: number, shares: readonly number[]): number[] {
  if (shares.length === 0) return [];
  const sum = shares.reduce((acc, share) => acc + share, 0);
  if (sum <= 0) return shares.map((_, i) => (i === 0 ? total : 0));
  const exact = shares.map((share) => (total * share) / sum);
  const parts = exact.map(Math.floor);
  let left = total - parts.reduce((acc, part) => acc + part, 0);
  const order = exact.map((value, i) => ({ i, fraction: value - Math.floor(value) })).sort((a, b) => b.fraction - a.fraction || a.i - b.i);
  for (let k = 0; left > 0; k = (k + 1) % order.length, left -= 1) {
    const index = order[k]?.i ?? 0;
    parts[index] = (parts[index] ?? 0) + 1;
  }
  return parts;
}

function volumetricWeight(dimensions: Dimensions | null, divisor: number): number | null {
  if (!dimensions || divisor <= 0) return null;
  const { length, width, height } = dimensions;
  if (length <= 0 || width <= 0 || height <= 0) return null;
  // Làm tròn lên 0,01 kg để cân hiện trên màn khớp với cước; nhà vận chuyển không làm tròn xuống.
  return Math.ceil(Math.round(((length * width * height) / divisor) * 1e6) / 1e4) / 100;
}

export function calcNhapHang(input: NhapHangInput): NhapHangResult {
  const { items, exchangeRate } = input;
  const itemGoods = items.map((item) => roundMoney(item.quantity * item.unitPriceCny * exchangeRate));
  const goods = itemGoods.reduce((acc, value) => acc + value, 0);
  const buyingFee = roundMoney(goods * input.buyingFeeRate);
  const domesticShipping = roundMoney(input.domesticShippingCny * exchangeRate);
  const volumetricWeightKg = volumetricWeight(input.dimensionsCm, input.volumetricDivisor);
  const usesVolumetric = volumetricWeightKg !== null && volumetricWeightKg > input.weightKg;
  const chargeableWeightKg = usesVolumetric ? volumetricWeightKg : input.weightKg;
  const internationalShipping = roundMoney(chargeableWeightKg * input.shippingPerKg);
  const total = goods + buyingFee + domesticShipping + internationalShipping + input.otherCosts;

  // Phí mua hộ tính trên tiền hàng nên luôn chia theo tiền hàng; chi phí chung chia theo cách người dùng chọn.
  const byWeight = input.allocation === 'weight' && items.length > 1;
  const allocationReady = !byWeight || items.every((item) => item.weightKg > 0);
  const fees = splitByShares(buyingFee, itemGoods);
  const shared = splitByShares(
    domesticShipping + internationalShipping + input.otherCosts,
    byWeight ? items.map((item) => item.weightKg) : itemGoods,
  );

  return {
    goods,
    buyingFee,
    domesticShipping,
    volumetricWeightKg,
    usesVolumetric,
    chargeableWeightKg,
    internationalShipping,
    otherCosts: input.otherCosts,
    total,
    allocationReady,
    items: items.map((item, i) => {
      const lineTotal = (itemGoods[i] ?? 0) + (fees[i] ?? 0) + (shared[i] ?? 0);
      const unitCost = allocationReady && item.quantity > 0 ? roundMoney(lineTotal / item.quantity, { step: UNIT_COST_STEP, mode: 'up' }) : null;
      const naiveUnitCost = roundMoney(item.unitPriceCny * exchangeRate);
      const extraPerUnit = unitCost === null ? null : unitCost - naiveUnitCost;
      return {
        goods: itemGoods[i] ?? 0,
        buyingFee: fees[i] ?? 0,
        sharedCost: shared[i] ?? 0,
        total: lineTotal,
        unitCost,
        naiveUnitCost,
        extraPerUnit,
        extraPercent: extraPerUnit === null ? null : percentOneDecimal(extraPerUnit, naiveUnitCost),
      };
    }),
  };
}
