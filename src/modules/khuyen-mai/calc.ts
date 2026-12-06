// Hàm tính thuần của Khuyến mãi (US-05). Phí sàn đi vào qua tham số; không đọc bảng phí, cấu hình hay giờ máy.
import { percentOneDecimal, roundMoney } from '@/core/money';

/** Giảm theo phần trăm (tỷ lệ thập phân, 0.2 = 20%), giảm số tiền (đồng), hoặc mua X tặng Y. */
export type Discount =
  | { type: 'percent'; value: number }
  | { type: 'amount'; value: number }
  | { type: 'buyXgetY'; x: number; y: number };

export type DiscountType = Discount['type'];

/** Tiền là số nguyên đồng. Phí cố định, quảng cáo và đóng gói tính một lần cho mỗi đơn. */
export type KhuyenMaiInput = {
  /** Giá gốc một sản phẩm. */
  price: number;
  /** Giá vốn một sản phẩm. */
  cost: number;
  /** Tổng phí sàn tính theo phần trăm doanh thu, tỷ lệ thập phân. */
  percentFees: number;
  /** Phí cố định của sàn mỗi đơn. */
  fixedFee: number;
  adsPerOrder: number;
  packaging: number;
  discount: Discount;
};

export type KhuyenMaiResult = {
  priceBefore: number;
  /** Doanh thu mỗi đơn sau giảm. Mua X tặng Y: X × giá gốc cho cả đơn. */
  priceAfter: number;
  /** Mức giảm quy ra tỷ lệ của giá gốc (mua X tặng Y: Y ÷ (X + Y)). */
  discountRate: number;
  profitBefore: number;
  /** Lãi mỗi đơn sau giảm. Luôn bằng `priceAfter − totalCostAfter`. */
  profitAfter: number;
  /** Như `profitAfter`; tên dùng cho mua X tặng Y (lãi cả đơn). */
  orderProfit: number;
  totalCostAfter: number;
  /** Biên lãi một chữ số thập phân (31.3 = 31,3%). `null` khi doanh thu bằng 0. */
  marginBeforePercent: number | null;
  marginAfterPercent: number | null;
  /** Mức giảm tối đa trước khi lỗ, phần trăm một chữ số thập phân; 0 khi đã lỗ trước giảm; `null` khi không tính được. */
  maxDiscountPercent: number | null;
  /** Mức giảm tối đa quy ra tiền, làm tròn xuống đến 1 đ. */
  maxDiscountAmount: number;
  /** Số đơn phải bán gấp mấy lần để giữ nguyên tổng lãi, làm tròn lên hai chữ số thập phân. `null` khi sau giảm không còn lãi. */
  orderMultiplier: number | null;
  isLoss: boolean;
};

const noNegZero = (value: number) => (value === 0 ? 0 : value);

/** Đưa mức giảm về khoảng hợp lệ (AC 7): phần trăm 0–100%, số tiền 0 đến giá gốc, X ≥ 1, Y ≥ 0. */
export function clampDiscount(discount: Discount, price: number): Discount {
  switch (discount.type) {
    case 'percent':
      return { type: 'percent', value: Math.min(1, Math.max(0, discount.value)) };
    case 'amount':
      return { type: 'amount', value: Math.min(Math.max(0, price), Math.max(0, discount.value)) };
    case 'buyXgetY':
      return { type: 'buyXgetY', x: Math.max(1, Math.floor(discount.x)), y: Math.max(0, Math.floor(discount.y)) };
  }
}

/** Doanh thu, số sản phẩm giao và tỷ lệ giảm của một đơn sau khuyến mãi. */
function orderAfter(price: number, discount: Discount): { revenue: number; units: number; rate: number } {
  switch (discount.type) {
    case 'percent':
      return { revenue: roundMoney(price * (1 - discount.value)), units: 1, rate: discount.value };
    case 'amount':
      return { revenue: price - discount.value, units: 1, rate: price === 0 ? 0 : discount.value / price };
    case 'buyXgetY': {
      const units = discount.x + discount.y;
      return { revenue: discount.x * price, units, rate: discount.y / units };
    }
  }
}

/**
 * Lãi trước và sau khuyến mãi. Lãi = doanh thu − số sản phẩm × giá vốn − phí % × doanh thu − phí cố định
 * − quảng cáo − đóng gói. Mức giảm tối đa = 1 − (chi phí cố định ÷ (1 − phí %)) ÷ giá gốc.
 */
export function calcKhuyenMai(input: KhuyenMaiInput): KhuyenMaiResult {
  const { price, cost, percentFees, fixedFee, adsPerOrder, packaging } = input;
  const discount = clampDiscount(input.discount, price);
  const perOrder = fixedFee + adsPerOrder + packaging;
  const totalCost = (revenue: number, units: number) => units * cost + roundMoney(percentFees * revenue) + perOrder;

  const profitBefore = noNegZero(price - totalCost(price, 1));
  const after = orderAfter(price, discount);
  const totalCostAfter = totalCost(after.revenue, after.units);
  const profitAfter = noNegZero(after.revenue - totalCostAfter);

  // Phần còn lại sau phí % của giá gốc, trừ chi phí cố định, chia phần còn lại đó: tỷ lệ giảm tối đa.
  const net = price * (1 - percentFees);
  const fixedCosts = cost + perOrder;
  const maxDiscountPercent = net <= 0 || price <= 0 ? null : Math.max(0, percentOneDecimal(net - fixedCosts, net) ?? 0);
  const breakEven = 1 - percentFees > 0 ? fixedCosts / (1 - percentFees) : Infinity;
  const maxDiscountAmount = Number.isFinite(breakEven) ? Math.max(0, roundMoney(price - breakEven, { mode: 'down' })) : 0;

  const orderMultiplier =
    profitAfter > 0 && profitBefore > 0 ? roundMoney((profitBefore * 100) / profitAfter, { mode: 'up' }) / 100 : null;

  return {
    priceBefore: price,
    priceAfter: after.revenue,
    discountRate: after.rate,
    profitBefore,
    profitAfter,
    orderProfit: profitAfter,
    totalCostAfter,
    marginBeforePercent: percentOneDecimal(profitBefore, price),
    marginAfterPercent: percentOneDecimal(profitAfter, after.revenue),
    maxDiscountPercent,
    maxDiscountAmount,
    orderMultiplier,
    isLoss: profitAfter < 0,
  };
}
