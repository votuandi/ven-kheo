// Đọc và cập nhật sổ Heo đất lưu trong preferences. Hàm thuần.
import type { PreferenceValue } from '@/core/preferences';

import { bankBalance, depositsTotal } from './calc';
import type { DepositEntry, PiggyBank, PiggyBook } from './schema';

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const text = (value: unknown) => (typeof value === 'string' ? value : '');

export const emptyBook: PiggyBook = { banks: [], deposits: [] };

function parseBank(value: unknown): PiggyBank | null {
  if (!isObject(value) || typeof value.id !== 'string' || text(value.name).trim() === '') return null;
  const { initialAmount, createdAt } = value;
  if (typeof initialAmount !== 'number' || !Number.isSafeInteger(initialAmount) || initialAmount < 0) return null;
  if (typeof createdAt !== 'number' || !Number.isFinite(createdAt)) return null;
  return { id: value.id, name: text(value.name).trim(), initialAmount, createdAt };
}

function parseDeposit(value: unknown): DepositEntry | null {
  if (!isObject(value) || typeof value.id !== 'string' || typeof value.bankId !== 'string') return null;
  const { amount, at } = value;
  if (typeof amount !== 'number' || !Number.isSafeInteger(amount) || amount <= 0) return null;
  if (typeof at !== 'number' || !Number.isFinite(at)) return null;
  return { id: value.id, bankId: value.bankId, amount, note: text(value.note), at };
}

/** Đọc sổ từ preferences; thiếu hay hỏng trả về sổ trống. Bỏ log của heo không còn tồn tại. */
export function readBook(value: PreferenceValue | undefined): PiggyBook {
  if (!isObject(value)) return emptyBook;
  const banks = Array.isArray(value.banks) ? value.banks.map(parseBank).filter((b): b is PiggyBank => b !== null) : [];
  const bankIds = new Set(banks.map((b) => b.id));
  const deposits = Array.isArray(value.deposits)
    ? value.deposits.map(parseDeposit).filter((d): d is DepositEntry => d !== null && bankIds.has(d.bankId))
    : [];
  return { banks, deposits };
}

/** Lịch sử bỏ tiền của một heo đất, mới nhất trước. */
export function depositsOf(book: PiggyBook, bankId: string): DepositEntry[] {
  return book.deposits.filter((d) => d.bankId === bankId).sort((a, b) => b.at - a.at);
}

export type BankSummary = {
  bank: PiggyBank;
  balance: number;
  addedTotal: number;
  deposits: DepositEntry[];
};

/** Danh sách heo đất kèm số dư hiện tại, xếp theo số tiền giảm dần rồi tên. */
export function bankSummaries(book: PiggyBook): BankSummary[] {
  return book.banks
    .map((bank) => {
      const deposits = depositsOf(book, bank.id);
      return {
        bank,
        balance: bankBalance(bank, deposits),
        addedTotal: depositsTotal(deposits),
        deposits,
      };
    })
    .sort((a, b) => b.balance - a.balance || a.bank.name.localeCompare(b.bank.name, 'vi'));
}

export function addBank(book: PiggyBook, bank: PiggyBank): PiggyBook {
  return { ...book, banks: [...book.banks, bank] };
}

export function renameBank(book: PiggyBook, bankId: string, name: string): PiggyBook {
  const trimmed = name.trim();
  if (trimmed === '') return book;
  return {
    ...book,
    banks: book.banks.map((b) => (b.id === bankId ? { ...b, name: trimmed } : b)),
  };
}

export function removeBank(book: PiggyBook, bankId: string): PiggyBook {
  return {
    banks: book.banks.filter((b) => b.id !== bankId),
    deposits: book.deposits.filter((d) => d.bankId !== bankId),
  };
}

export function addDeposit(book: PiggyBook, entry: DepositEntry): PiggyBook {
  if (!book.banks.some((b) => b.id === entry.bankId)) return book;
  return { ...book, deposits: [...book.deposits, entry] };
}

export function removeDeposit(book: PiggyBook, entryId: string): PiggyBook {
  return { ...book, deposits: book.deposits.filter((d) => d.id !== entryId) };
}

export function restoreDeposit(book: PiggyBook, entry: DepositEntry, index: number): PiggyBook {
  if (!book.banks.some((b) => b.id === entry.bankId)) return book;
  if (book.deposits.some((d) => d.id === entry.id)) return book;
  const deposits = [...book.deposits];
  deposits.splice(Math.min(Math.max(index, 0), deposits.length), 0, entry);
  return { ...book, deposits };
}
