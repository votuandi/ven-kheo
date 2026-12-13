// Sổ mừng cưới: đọc sổ đã lưu, ghi thêm, lọc theo tên, gom hồ sơ từng người, gợi ý số tiền và xuất CSV. Hàm thuần.
import { tableToCsv } from '@/core/csv';
import { t } from '@/core/i18n';
import { formatMoney } from '@/core/money';
import type { PreferenceValue } from '@/core/preferences';

import { giftTotal, type GiftTotal } from './calc';
import { eventKinds, type Book, type EventKind, type Gift, type GiftEvent, type Person, type Tab } from './schema';

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const text = (value: unknown) => (typeof value === 'string' ? value : '');
const isTime = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

export const emptyBook: Book = { events: [], people: [], gifts: [] };

function parseEvent(value: unknown): GiftEvent | null {
  if (!isObject(value) || typeof value.id !== 'string' || !isTime(value.at)) return null;
  const kind = eventKinds.find((item) => item === value.kind);
  const customName = typeof value.name === 'string' && value.name.trim() !== '' ? value.name.trim() : undefined;
  if (!kind && !customName) return null;
  return customName ? { id: value.id, kind: kind ?? 'wedding', name: customName, at: value.at } : { id: value.id, kind: kind!, at: value.at };
}

function parsePerson(value: unknown): Person | null {
  if (!isObject(value) || typeof value.id !== 'string' || text(value.name).trim() === '') return null;
  return { id: value.id, name: text(value.name), relation: text(value.relation) };
}

function parseGift(value: unknown): Gift | null {
  if (!isObject(value) || typeof value.id !== 'string' || typeof value.personId !== 'string') return null;
  const { amount, at } = value;
  if (typeof amount !== 'number' || !Number.isSafeInteger(amount) || amount <= 0 || !isTime(at)) return null;
  const direction: Tab = value.direction === 'given' ? 'given' : 'received';
  const eventId = direction === 'received' && typeof value.eventId === 'string' ? value.eventId : null;
  if (direction === 'received' && eventId === null) return null;
  return { id: value.id, personId: value.personId, direction, eventId, amount, at };
}

const parseList = <T>(value: unknown, parse: (item: unknown) => T | null): T[] =>
  Array.isArray(value) ? value.map(parse).filter((item): item is T => item !== null) : [];

/** Sổ đã lưu; thiếu hay hỏng thì là sổ trống. Phong bì của người hay sự kiện không còn trong sổ thì bỏ. */
export function readBook(value: PreferenceValue | undefined): Book {
  if (!isObject(value)) return emptyBook;
  const events = parseList(value.events, parseEvent);
  const people = parseList(value.people, parsePerson);
  const eventIds = new Set(events.map((event) => event.id));
  const personIds = new Set(people.map((person) => person.id));
  const gifts = parseList(value.gifts, parseGift).filter((gift) => personIds.has(gift.personId) && (gift.eventId === null || eventIds.has(gift.eventId)));
  return { events, people, gifts };
}

/** Tên để so khi tìm: bỏ dấu (cả đ), chữ thường, gộp khoảng trắng (AC 2). */
export function foldName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}

/** Tên có chứa chuỗi tìm, không phân biệt hoa thường và dấu (AC 2). Ô tìm trống thì mọi tên đều khớp. */
export function matchesName(name: string, query: string): boolean {
  return foldName(name).includes(foldName(query));
}

/** Khóa nhận người: giữ dấu (Lan khác Lân), không phân biệt hoa thường và khoảng trắng thừa. */
const personKey = (name: string) => name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('vi');

export function findPerson(book: Book, name: string): Person | undefined {
  const key = personKey(name);
  return book.people.find((person) => personKey(person.name) === key);
}

const pad = (n: number) => String(n).padStart(2, '0');
/** `08/11/2026` theo giờ máy. */
export function dateLabel(ms: number): string {
  const date = new Date(ms);
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}

export function eventKindLabel(kind: EventKind): string {
  return t(`modules.mung-cuoi.eventKind.${kind}`);
}

/** `Đám cưới 08/11/2026` hoặc tên sự kiện tự nhập kèm ngày. */
export function eventLabel(event: GiftEvent): string {
  const title = event.name?.trim() || eventKindLabel(event.kind);
  return t('modules.mung-cuoi.eventLabel', { kind: title, date: dateLabel(event.at) });
}

/** Sự kiện mặc định khi mở màn: ngày muộn nhất, cùng ngày thì cái thêm sau. */
export function latestEvent(book: Book): GiftEvent | undefined {
  return book.events.reduce<GiftEvent | undefined>((latest, event) => (!latest || event.at >= latest.at ? event : latest), undefined);
}

export type GiftRow = { gift: Gift; person: Person };

/**
 * Dòng của một tab: Đã nhận chỉ gồm phong bì của sự kiện `eventId`, Đã đi gồm mọi khoản đã đi; lọc theo tên
 * (AC 2), nhiều tiền trước như mockup.
 */
export function tabRows(book: Book, tab: Tab, eventId: string | null, query: string): GiftRow[] {
  if (tab === 'received' && eventId === null) return [];
  const people = new Map(book.people.map((person) => [person.id, person]));
  const rows: GiftRow[] = [];
  for (const gift of book.gifts) {
    if (gift.direction !== tab || (tab === 'received' && gift.eventId !== eventId)) continue;
    const person = people.get(gift.personId);
    if (person && matchesName(person.name, query)) rows.push({ gift, person });
  }
  return rows.sort((a, b) => b.gift.amount - a.gift.amount || a.person.name.localeCompare(b.person.name, 'vi'));
}

/** Tổng của đúng các dòng đang hiển thị (AC 4). */
export function tabSummary(rows: readonly GiftRow[]): GiftTotal {
  return giftTotal(rows.map((row) => row.gift.amount));
}

const giftsOf = (book: Book, personId: string, direction: Tab) =>
  book.gifts.filter((gift) => gift.personId === personId && gift.direction === direction).sort((a, b) => b.at - a.at);

export type PersonProfile = {
  received: { gift: Gift; event: GiftEvent | undefined }[];
  given: Gift[];
  receivedTotal: number;
  givenTotal: number;
};

/** Hồ sơ một người: khoản đã nhận qua mọi sự kiện và khoản đã đi, mới nhất trước (AC 3). */
export function personProfile(book: Book, personId: string): PersonProfile {
  const events = new Map(book.events.map((event) => [event.id, event]));
  const received = giftsOf(book, personId, 'received').map((gift) => ({ gift, event: gift.eventId ? events.get(gift.eventId) : undefined }));
  const given = giftsOf(book, personId, 'given');
  return {
    received,
    given,
    receivedTotal: giftTotal(received.map((item) => item.gift.amount)).total,
    givenTotal: giftTotal(given.map((gift) => gift.amount)).total,
  };
}

/** Dòng phụ dưới tên: quan hệ, và khoản gần nhất ở chiều kia ("mình đã đi 500.000 đ năm 2024"). */
export function rowCaption(book: Book, row: GiftRow): string {
  const other = giftsOf(book, row.person.id, row.gift.direction === 'received' ? 'given' : 'received')[0];
  const parts = [row.person.relation.trim()];
  if (other) {
    const key = other.direction === 'given' ? 'modules.mung-cuoi.caption.given' : 'modules.mung-cuoi.caption.received';
    parts.push(t(key, { amount: formatMoney(other.amount), year: new Date(other.at).getFullYear() }));
  }
  return parts.filter((part) => part !== '').join(' · ');
}

/** Khi đi mừng `name`: số người đó mừng mình lần gần nhất, để gợi ý (mô tả tính năng). */
export function receivedSuggestion(book: Book, name: string): { name: string; amount: number } | null {
  const person = findPerson(book, name);
  const last = person ? giftsOf(book, person.id, 'received')[0] : undefined;
  return person && last ? { name: person.name, amount: last.amount } : null;
}

export function addEvent(book: Book, event: GiftEvent): Book {
  return { ...book, events: [...book.events, event] };
}

export function addGift(book: Book, gift: Gift, person?: Person): Book {
  const people = person && !book.people.some((item) => item.id === person.id) ? [...book.people, person] : book.people;
  return { ...book, people, gifts: [...book.gifts, gift] };
}

export function removeGift(book: Book, giftId: string): Book {
  return { ...book, gifts: book.gifts.filter((gift) => gift.id !== giftId) };
}

/** Đặt lại một phong bì đã xóa về đúng vị trí cũ (hoàn tác). */
export function restoreGift(book: Book, gift: Gift, index: number): Book {
  if (book.gifts.some((item) => item.id === gift.id)) return book;
  const gifts = [...book.gifts];
  gifts.splice(Math.min(Math.max(index, 0), gifts.length), 0, gift);
  return { ...book, gifts };
}

export function setRelation(book: Book, personId: string, relation: string): Book {
  return { ...book, people: book.people.map((person) => (person.id === personId ? { ...person, relation: relation.trim() } : person)) };
}

/** Cả sổ ra CSV, mỗi phong bì một dòng, cũ trước; số tiền là số nguyên đồng để bảng tính cộng được. */
export function bookCsv(book: Book): string {
  const people = new Map(book.people.map((person) => [person.id, person]));
  const events = new Map(book.events.map((event) => [event.id, event]));
  const header = (['name', 'relation', 'direction', 'event', 'amount', 'date'] as const).map((key) => t(`modules.mung-cuoi.csv.${key}`));
  const rows = [...book.gifts]
    .sort((a, b) => a.at - b.at)
    .map((gift) => {
      const person = people.get(gift.personId);
      const event = gift.eventId ? events.get(gift.eventId) : undefined;
      return [person?.name ?? '', person?.relation ?? '', t(`modules.mung-cuoi.tab.${gift.direction}`), event ? eventLabel(event) : '', gift.amount, dateLabel(gift.at)];
    });
  return tableToCsv([header, ...rows]);
}

/** Đọc ô ngày `dd/mm/yyyy` hoặc `dd/mm` (năm của `now`), lấy giữa trưa. Ngày không có thật thì `null`. */
export function parseDate(value: string, now: number): number | null {
  const match = /^\s*(\d{1,2})\s*\/\s*(\d{1,2})(?:\s*\/\s*(\d{4}))?\s*$/.exec(value);
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = match[3] ? Number(match[3]) : new Date(now).getFullYear();
  const date = new Date(year, month - 1, day, 12);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return date.getTime();
}
