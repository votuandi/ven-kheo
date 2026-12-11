// Hàm tính Báo giá (US-16). Thuần: mọi số đi qua đối số. Tiền là số nguyên đồng.
import { roundMoney } from '@/core/money';

export type BaoGiaItem = {
  /** Số lượng; có thể lẻ (m², mét). */
  quantity: number;
  /** Đơn giá, số nguyên đồng. */
  unitPrice: number;
};

/** Giảm giá theo số tiền (đồng) hoặc phần trăm tạm tính (tỷ lệ thập phân, 0.1 = 10%). */
export type BaoGiaDiscount = { kind: 'amount'; value: number } | { kind: 'percent'; value: number };

export type BaoGiaInput = { items: readonly BaoGiaItem[]; discount: BaoGiaDiscount };

export type BaoGiaResult = {
  subtotal: number;
  /** Số tiền giảm thật, không vượt tạm tính. */
  discount: number;
  total: number;
};

/** Thành tiền một dòng: số lượng × đơn giá, làm tròn gần nhất đến đồng. */
export function lineAmount({ quantity, unitPrice }: BaoGiaItem): number {
  return roundMoney(quantity * unitPrice);
}

/** Tạm tính, giảm giá và tổng báo giá (AC 1). Giảm không quá tạm tính nên tổng không âm. */
export function calcBaoGia({ items, discount }: BaoGiaInput): BaoGiaResult {
  const subtotal = items.reduce((sum, item) => sum + lineAmount(item), 0);
  const wanted = discount.kind === 'amount' ? roundMoney(discount.value) : roundMoney(subtotal * discount.value);
  const off = Math.min(subtotal, Math.max(0, wanted));
  return { subtotal, discount: off, total: subtotal - off };
}
