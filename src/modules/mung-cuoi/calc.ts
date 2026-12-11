// Hàm tính của Sổ mừng cưới (US-27). Hàm thuần: tiền là số nguyên đồng.

export type GiftTotal = {
  /** Tổng tiền các dòng (AC 4). */
  total: number;
  /** Số phong bì. */
  count: number;
};

/** Tổng một tab bằng đúng tổng các dòng được đưa vào; màn truyền các dòng đang hiển thị (AC 4). */
export function giftTotal(amounts: readonly number[]): GiftTotal {
  return { total: amounts.reduce((sum, amount) => sum + amount, 0), count: amounts.length };
}
