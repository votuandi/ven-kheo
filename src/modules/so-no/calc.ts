// Hàm tính của Sổ nợ (US-26). Hàm thuần: mọi số đi qua đối số, tiền là số nguyên đồng.
import type { EntryKind } from './schema';

type Movement = { kind: EntryKind; amount: number };

/** Số dư một người: tổng ghi nợ trừ tổng đã trả (AC 1). Âm khi người dùng đã xác nhận trả dư. */
export function balanceOf(entries: readonly Movement[]): number {
  return entries.reduce((sum, entry) => sum + (entry.kind === 'debt' ? entry.amount : -entry.amount), 0);
}

/**
 * Ghi trả `amount` khi số dư đang là `balance`: trả quá số còn nợ thì cần người dùng xác nhận trả dư,
 * để số dư không âm ngoài ý muốn (AC 1).
 */
export function checkPayment(balance: number, amount: number): 'ok' | 'overpay' {
  return amount > Math.max(balance, 0) ? 'overpay' : 'ok';
}

export type BookTotal = {
  /** Tổng số dư của những người còn nợ (AC 2). */
  total: number;
  /** Số người còn nợ. */
  count: number;
};

/** Tổng đang nợ trong một chiều: cộng số dư dương; người đã trả hết hay trả dư không tính. */
export function bookTotal(balances: readonly number[]): BookTotal {
  const owing = balances.filter((balance) => balance > 0);
  return { total: owing.reduce((sum, balance) => sum + balance, 0), count: owing.length };
}
