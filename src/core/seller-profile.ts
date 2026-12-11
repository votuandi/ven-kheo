// Hồ sơ người bán in trên chứng từ (US-15): nhập một lần, lưu trong cài đặt trên máy (SQLite). Tài khoản ngân
// hàng chỉ lưu trong máy (AC 5): không vào sự kiện đo lường, không vào tệp sao lưu (src/core/backup.ts).
import { findBank } from '@/core/banks';
import type { PreferenceValue } from '@/core/preferences';
import { ACCOUNT_NUMBER_PATTERN } from '@/core/vietqr';

/** Khóa trong cài đặt đã lưu. */
export const SELLER_PROFILE_KEY = 'sellerProfile';

export type BankAccount = {
  /** Mã BIN của ngân hàng (src/core/banks.ts). */
  bin: string;
  accountNumber: string;
  /** Tên chủ tài khoản, in hoa không dấu như trên thẻ. */
  accountName: string;
};

export type SellerProfile = {
  name: string;
  phone: string;
  /** Địa chỉ ngắn in cạnh số điện thoại. */
  address: string;
  /** Logo dạng data URI JPEG; chỉ in khi có gói mở logo riêng. */
  logo: string | null;
  bank: BankAccount | null;
};

export const emptySellerProfile: SellerProfile = { name: '', phone: '', address: '', logo: null, bank: null };

const text = (value: unknown) => (typeof value === 'string' ? value : '');

function parseBank(value: unknown): BankAccount | null {
  if (typeof value !== 'object' || value === null) return null;
  const raw = value as Record<string, unknown>;
  const bank = { bin: text(raw.bin), accountNumber: text(raw.accountNumber), accountName: text(raw.accountName) };
  return isBankAccountValid(bank) ? bank : null;
}

/** Đọc hồ sơ đã lưu; chưa có hoặc hỏng thì `null`. Tài khoản sai dạng bị bỏ, phiếu xuất không có mã QR. */
export function parseSellerProfile(value: unknown): SellerProfile | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  const logo = text(raw.logo);
  return {
    name: text(raw.name),
    phone: text(raw.phone),
    address: text(raw.address),
    logo: logo.startsWith('data:image/') ? logo : null,
    bank: parseBank(raw.bank),
  };
}

export function serializeSellerProfile(profile: SellerProfile): PreferenceValue {
  return {
    name: profile.name.trim(),
    phone: profile.phone.trim(),
    address: profile.address.trim(),
    logo: profile.logo,
    bank: profile.bank ? { ...profile.bank } : null,
  };
}

/** Tài khoản dùng được cho mã QR: ngân hàng có trong danh sách, số tài khoản đúng dạng, có tên chủ tài khoản. */
export function isBankAccountValid(bank: BankAccount): boolean {
  return findBank(bank.bin) !== undefined && ACCOUNT_NUMBER_PATTERN.test(bank.accountNumber) && bank.accountName.trim() !== '';
}

/** Tên chủ tài khoản như in trên thẻ: in hoa, bỏ dấu. */
export function normalizeAccountName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trimStart();
}
