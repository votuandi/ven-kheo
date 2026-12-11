// Hàm tính thuần của module Heo đất. Mọi số đi qua đối số, tiền là số nguyên đồng.
import type { DepositEntry, PiggyBank } from './schema';

/** Tổng tiền đã bỏ thêm vào một heo đất (không gồm tiền đặt sẵn). */
export function depositsTotal(deposits: readonly Pick<DepositEntry, 'amount'>[]): number {
  return deposits.reduce((sum, entry) => sum + entry.amount, 0);
}

/** Số tiền hiện tại của một heo đất = tiền đặt sẵn + tổng các lần bỏ tiền. */
export function bankBalance(
  bank: Pick<PiggyBank, 'initialAmount'>,
  deposits: readonly Pick<DepositEntry, 'amount'>[],
): number {
  return bank.initialAmount + depositsTotal(deposits);
}

export type SavingsTotal = {
  /** Tổng tiền hiện có trên mọi heo đất. */
  total: number;
  /** Số lượng heo đất. */
  bankCount: number;
  /** Tổng số lần bỏ tiền. */
  depositCount: number;
};

/** Tổng hợp toàn bộ heo đất. */
export function savingsTotal(
  banks: readonly PiggyBank[],
  deposits: readonly DepositEntry[],
): SavingsTotal {
  const bankIds = new Set(banks.map((b) => b.id));
  const validDeposits = deposits.filter((d) => bankIds.has(d.bankId));
  const initialSum = banks.reduce((sum, b) => sum + b.initialAmount, 0);
  const depositSum = depositsTotal(validDeposits);
  return {
    total: initialSum + depositSum,
    bankCount: banks.length,
    depositCount: validDeposits.length,
  };
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Định dạng ngày giờ cụ thể `HH:mm dd/MM/yyyy` theo giờ máy. */
export function formatDateTime(ms: number): string {
  const d = new Date(ms);
  return `${pad(d.getHours())}:${pad(d.getMinutes())} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

/**
 * Đọc chuỗi ngày giờ `HH:mm dd/MM/yyyy` (hoặc `dd/MM/yyyy` lấy giờ hiện tại từ `fallbackNow`).
 * Bỏ trống trả `fallbackNow`. Sai định dạng hoặc ngày không có thật trả `null`.
 */
export function parseDateTime(text: string, fallbackNow: number): number | null {
  const trimmed = text.trim();
  if (trimmed === '') return fallbackNow;

  const fullMatch = /^(\d{1,2}):(\d{2})\s+(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmed);
  if (fullMatch) {
    const hour = Number(fullMatch[1]);
    const minute = Number(fullMatch[2]);
    const day = Number(fullMatch[3]);
    const month = Number(fullMatch[4]);
    const year = Number(fullMatch[5]);
    if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
    const d = new Date(year, month - 1, day, hour, minute, 0, 0);
    if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) return null;
    return d.getTime();
  }

  const dateOnlyMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmed);
  if (dateOnlyMatch) {
    const day = Number(dateOnlyMatch[1]);
    const month = Number(dateOnlyMatch[2]);
    const year = Number(dateOnlyMatch[3]);
    const ref = new Date(fallbackNow);
    const d = new Date(year, month - 1, day, ref.getHours(), ref.getMinutes(), 0, 0);
    if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) return null;
    return d.getTime();
  }

  return null;
}
