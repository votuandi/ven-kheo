// Hàm tính của Chia tiền trọ (US-23). Hàm thuần: mọi số đi qua đối số.
import { roundMoney } from '@/core/money';

/** Cách chia một khoản: đều mỗi người, theo số ngày ở, hoặc theo tỷ lệ tự nhập (số phần của mỗi người). */
export type SplitMethod = 'equal' | 'byDays' | 'custom';

/** Phần của mỗi người làm tròn đến 1.000 đ; phần lẻ dồn cho người đứng tên phòng. */
export const SHARE_STEP = 1000;

/** Một người ở: số ngày ở trong tháng và số phần tự nhập. */
export type Roommate = { days: number; weight: number };

export type Bill = { amount: number; method: SplitMethod };

export type BillSplit = Bill & { shares: number[] };

export type SplitInput = {
  bills: readonly Bill[];
  people: readonly Roommate[];
  /** Vị trí người đứng tên phòng trong `people`. */
  holderIndex: number;
};

export type SplitResult = {
  /** Từng khoản, mỗi người một phần theo thứ tự `people` (AC 3). */
  bills: BillSplit[];
  /** Tổng mỗi người trả, bằng tổng các phần của người đó. */
  totals: number[];
  /** Tổng hóa đơn tháng, bằng tổng `totals` (AC 2). */
  total: number;
};

/** Trọng số chia của mỗi người theo cách chia. Số âm hoặc không hợp lệ tính là 0. */
export function weightsOf(people: readonly Roommate[], method: SplitMethod): number[] {
  const clean = (value: number) => (Number.isFinite(value) && value > 0 ? value : 0);
  if (method === 'equal') return people.map(() => 1);
  if (method === 'byDays') return people.map((person) => clean(person.days));
  return people.map((person) => clean(person.weight));
}

/**
 * Chia `amount` theo `weights`. Mọi người trừ người đứng tên trả phần làm tròn gần nhất đến 1.000 đ; người đứng tên
 * trả phần còn lại, nên tổng các phần bằng đúng `amount` (AC 2). Khi làm tròn gần nhất làm phần còn lại âm, mọi người
 * làm tròn xuống để người đứng tên không trả số âm. `null`: không có ai hoặc tổng trọng số bằng 0.
 */
export function splitAmount(amount: number, weights: readonly number[], holderIndex: number): number[] | null {
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  if (weights.length === 0 || totalWeight <= 0 || holderIndex < 0 || holderIndex >= weights.length) return null;
  const attempt = (mode: 'nearest' | 'down') => {
    const shares = weights.map((weight, i) => (i === holderIndex ? 0 : roundMoney((amount * weight) / totalWeight, { step: SHARE_STEP, mode })));
    shares[holderIndex] = amount - shares.reduce((a, b) => a + b, 0);
    return shares;
  };
  const nearest = attempt('nearest');
  return (nearest[holderIndex] ?? 0) >= 0 ? nearest : attempt('down');
}

/**
 * Chia mọi khoản của tháng, mỗi khoản theo cách chia riêng (AC 3). Khoản 0 đ không cần chia. `null`: chưa có người
 * ở, người đứng tên không hợp lệ, hoặc một khoản có tiền mà tổng trọng số của cách chia bằng 0 (ví dụ chia theo ngày
 * ở mà chưa ai có ngày ở).
 */
export function splitBills({ bills, people, holderIndex }: SplitInput): SplitResult | null {
  if (people.length === 0 || holderIndex < 0 || holderIndex >= people.length) return null;
  const splits: BillSplit[] = [];
  for (const bill of bills) {
    const shares = bill.amount === 0 ? people.map(() => 0) : splitAmount(bill.amount, weightsOf(people, bill.method), holderIndex);
    if (shares === null) return null;
    splits.push({ amount: bill.amount, method: bill.method, shares });
  }
  const totals = people.map((_, i) => splits.reduce((sum, bill) => sum + (bill.shares[i] ?? 0), 0));
  return { bills: splits, totals, total: splits.reduce((sum, bill) => sum + bill.amount, 0) };
}
