// Thao tác thuần trên báo giá, bảng giá và danh bạ khách (US-16). Không đọc giờ máy hay cài đặt: mọi thứ qua đối số.
import { t } from '@/core/i18n';
import { matchesRecordName } from '@/core/records';

import { calcBaoGia, type BaoGiaResult } from './calc';
import { DEFAULT_VALID_DAYS, type Customer, type PriceCategory, type PriceItem, type Quote, type QuoteLine, type QuoteStatus } from './schema';
import { templateIds, templateTitle } from './templates';

const DAY_MS = 86_400_000;

/** `12` → `0012`. */
export function formatQuoteNumber(number: number): string {
  return String(number).padStart(4, '0');
}

/**
 * Số cho báo giá mới: lớn hơn mọi số đã cấp (bộ đếm) và mọi số đang dùng. Bộ đếm không giảm khi xóa nên số đã
 * xóa không bị cấp lại (AC 3).
 */
export function nextQuoteNumber(lastIssued: number, used: readonly number[]): number {
  return used.reduce((max, number) => Math.max(max, number), Math.max(0, lastIssued)) + 1;
}

export type NumberedQuote = { id: string; number: number; createdAt: number };

/**
 * Báo giá trùng số (ví dụ nhân bản ở màn Đã lưu, khôi phục từ tệp): bản tạo trước giữ số, bản sau nhận số mới.
 * Trả số mới theo mã báo giá và số lớn nhất đã cấp.
 */
export function renumberDuplicates(quotes: readonly NumberedQuote[], lastIssued: number): { changes: Map<string, number>; lastIssued: number } {
  const ordered = [...quotes].sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
  const seen = new Set<number>();
  const changes = new Map<string, number>();
  let last = nextQuoteNumber(lastIssued, quotes.map((quote) => quote.number)) - 1;
  for (const quote of ordered) {
    if (quote.number > 0 && !seen.has(quote.number)) {
      seen.add(quote.number);
      continue;
    }
    last += 1;
    changes.set(quote.id, last);
  }
  return { changes, lastIssued: last };
}

export function newQuote(number: number, issuedAt: number): Quote {
  return {
    number,
    issuedAt,
    validDays: DEFAULT_VALID_DAYS,
    customer: null,
    lines: [],
    discount: { kind: 'amount', value: 0 },
    note: '',
    status: 'draft',
    paidAt: null,
  };
}

export function computeQuote(quote: Pick<Quote, 'lines' | 'discount'>): BaoGiaResult {
  return calcBaoGia({ items: quote.lines, discount: quote.discount });
}

/** Ngày hết hiệu lực, mili giây. */
export function validUntil(quote: Pick<Quote, 'issuedAt' | 'validDays'>): number {
  return quote.issuedAt + quote.validDays * DAY_MS;
}

/**
 * Thêm một hạng mục từ bảng giá bằng một lần chạm. Hạng mục đã có trong báo giá với cùng đơn giá thì tăng số lượng
 * thêm 1 (chạm hai lần "Vệ sinh máy lạnh" ra × 2).
 */
export function addFromPriceList(lines: readonly QuoteLine[], item: PriceItem): QuoteLine[] {
  const index = lines.findIndex((line) => line.priceItemId === item.id && line.unitPrice === item.unitPrice);
  if (index < 0) return [...lines, { priceItemId: item.id, name: item.name, unit: item.unit, quantity: 1, unitPrice: item.unitPrice }];
  return lines.map((line, i) => (i === index ? { ...line, quantity: line.quantity + 1 } : line));
}

/** Giảm số lượng đi 1 cho hạng mục từ bảng giá; nếu còn 1 thì bỏ khỏi báo giá. */
export function subtractFromPriceList(lines: readonly QuoteLine[], item: PriceItem): QuoteLine[] {
  const exactIndex = lines.findIndex((line) => line.priceItemId === item.id && line.unitPrice === item.unitPrice);
  const index = exactIndex >= 0 ? exactIndex : lines.findIndex((line) => line.priceItemId === item.id);
  if (index < 0) return [...lines];
  const target = lines[index];
  if (!target || target.quantity <= 1) return lines.filter((_, i) => i !== index);
  return lines.map((line, i) => (i === index ? { ...line, quantity: line.quantity - 1 } : line));
}

/** Đổi số lượng, đơn giá của một dòng. Chỉ đổi báo giá; bảng giá gốc giữ nguyên (AC 2). */
export function editLine(lines: readonly QuoteLine[], index: number, change: Pick<QuoteLine, 'quantity' | 'unitPrice'>): QuoteLine[] {
  return lines.map((line, i) => (i === index ? { ...line, ...change } : line));
}

export function removeLine(lines: readonly QuoteLine[], index: number): QuoteLine[] {
  return lines.filter((_, i) => i !== index);
}

/** Ghi đơn giá mới vào bảng giá gốc, chỉ khi người dùng chọn cập nhật (AC 2). */
export function updatePriceItem(list: readonly PriceItem[], id: string, unitPrice: number): PriceItem[] {
  return list.map((item) => (item.id === id ? { ...item, unitPrice } : item));
}

/** Thêm mới hoặc cập nhật trọn bộ thông tin một hạng mục trong bảng giá của tôi. */
export function upsertPriceItem(list: readonly PriceItem[], item: PriceItem): PriceItem[] {
  return list.some((entry) => entry.id === item.id) ? list.map((entry) => (entry.id === item.id ? item : entry)) : [...list, item];
}

/** Xóa một hạng mục khỏi bảng giá của tôi. */
export function removePriceItem(list: readonly PriceItem[], id: string): PriceItem[] {
  return list.filter((entry) => entry.id !== id);
}

/** Danh sách nhóm hạng mục mặc định cho Bảng giá của tôi. */
export function defaultPriceCategories(): PriceCategory[] {
  return templateIds.map((id) => ({ id, name: t(templateTitle(id)) }));
}

/** Thêm mới hoặc đổi tên một nhóm hạng mục. */
export function upsertPriceCategory(list: readonly PriceCategory[], category: PriceCategory): PriceCategory[] {
  return list.some((entry) => entry.id === category.id) ? list.map((entry) => (entry.id === category.id ? category : entry)) : [...list, category];
}

/** Xóa một nhóm hạng mục. */
export function removePriceCategory(list: readonly PriceCategory[], id: string): PriceCategory[] {
  return list.filter((entry) => entry.id !== id);
}

/** Gỡ nhóm đã xóa khỏi các hạng mục bảng giá đang gắn nhóm đó. */
export function clearItemCategory(list: readonly PriceItem[], categoryId: string): PriceItem[] {
  return list.map((item) => (item.categoryId === categoryId ? { ...item, categoryId: null } : item));
}

/** Thêm hoặc sửa một khách trong danh bạ theo mã. */
export function upsertCustomer(list: readonly Customer[], customer: Customer): Customer[] {
  return list.some((item) => item.id === customer.id) ? list.map((item) => (item.id === customer.id ? customer : item)) : [...list, customer];
}

/** Đổi trạng thái. Chuyển sang đã thu ghi ngày thu; rời đã thu thì bỏ ngày thu. */
export function setStatus(quote: Quote, status: QuoteStatus, now: number): Quote {
  if (status === 'paid') return { ...quote, status, paidAt: quote.status === 'paid' && quote.paidAt !== null ? quote.paidAt : now };
  return { ...quote, status, paidAt: null };
}

/** Lọc danh sách theo trạng thái (`null` là mọi trạng thái) và tìm theo tên khách, không phân biệt dấu (AC 5). */
export function filterQuotes<T extends { quote: Quote }>(items: readonly T[], status: QuoteStatus | null, query: string): T[] {
  return items.filter((item) => (status === null || item.quote.status === status) && matchesRecordName(item.quote.customer?.name ?? '', query));
}

const isText = (value: unknown): value is string => typeof value === 'string';
const isMoney = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
const isQuantity = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;

function asObject(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

export function parsePriceItem(value: unknown): PriceItem | null {
  const raw = asObject(value);
  if (!raw || !isText(raw.id) || !isText(raw.name) || !isText(raw.unit) || !isMoney(raw.unitPrice)) return null;
  const base: PriceItem = { id: raw.id, name: raw.name, unit: raw.unit, unitPrice: raw.unitPrice };
  if (isText(raw.categoryId) && raw.categoryId.trim() !== '') return { ...base, categoryId: raw.categoryId };
  return base;
}

export function parsePriceCategory(value: unknown): PriceCategory | null {
  const raw = asObject(value);
  if (!raw || !isText(raw.id) || !isText(raw.name) || raw.name.trim() === '') return null;
  return { id: raw.id, name: raw.name.trim() };
}

export function parseCustomer(value: unknown): Customer | null {
  const raw = asObject(value);
  if (!raw || !isText(raw.id) || !isText(raw.name)) return null;
  return { id: raw.id, name: raw.name, phone: isText(raw.phone) ? raw.phone : '', address: isText(raw.address) ? raw.address : '' };
}

export function parseLine(value: unknown): QuoteLine | null {
  const raw = asObject(value);
  if (!raw || !isText(raw.name) || !isQuantity(raw.quantity) || !isMoney(raw.unitPrice)) return null;
  return {
    priceItemId: isText(raw.priceItemId) ? raw.priceItemId : null,
    name: raw.name,
    unit: isText(raw.unit) ? raw.unit : '',
    quantity: raw.quantity,
    unitPrice: raw.unitPrice,
  };
}

function parseList<T>(value: unknown, parse: (item: unknown) => T | null): T[] {
  return Array.isArray(value) ? value.map(parse).filter((item): item is T => item !== null) : [];
}

/** Bảng giá đã lưu trong cài đặt; dữ liệu hỏng thì bỏ dòng hỏng. */
export const readPriceList = (value: unknown): PriceItem[] => parseList(value, parsePriceItem);

/** Nhóm hạng mục bảng giá; nếu chưa từng lưu thì dùng 3 nhóm mặc định. */
export const readPriceCategories = (value: unknown): PriceCategory[] =>
  value === undefined ? defaultPriceCategories() : parseList(value, parsePriceCategory);

/** Danh bạ khách đã lưu trong cài đặt. */
export const readCustomers = (value: unknown): Customer[] => parseList(value, parseCustomer);

export const readLines = (value: unknown): QuoteLine[] => parseList(value, parseLine);
