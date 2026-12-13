// Sổ nợ: đọc sổ đã lưu, ghi thêm, gom số dư từng người, dựng lời nhắc và giấy nhắc nợ. Hàm thuần.
import type { BusinessDocument } from '@/core/document';
import { t } from '@/core/i18n';
import { formatMoney } from '@/core/money';
import type { PreferenceValue } from '@/core/preferences';

import { balanceOf, bookTotal, type BookTotal } from './calc';
import type { Book, Direction, Entry, Person } from './schema';

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const text = (value: unknown) => (typeof value === 'string' ? value : '');

export const emptyBook: Book = { people: [], entries: [] };

function parsePerson(value: unknown): Person | null {
  if (!isObject(value) || typeof value.id !== 'string' || text(value.name).trim() === '') return null;
  return { id: value.id, name: text(value.name), direction: value.direction === 'iOwe' ? 'iOwe' : 'owedToMe' };
}

function parseEntry(value: unknown): Entry | null {
  if (!isObject(value) || typeof value.id !== 'string' || typeof value.personId !== 'string') return null;
  const { amount, at, reminderAt } = value;
  if (typeof amount !== 'number' || !Number.isSafeInteger(amount) || amount <= 0) return null;
  if (typeof at !== 'number' || !Number.isFinite(at)) return null;
  const parsedReminder = typeof reminderAt === 'number' && Number.isFinite(reminderAt) && reminderAt > 0 ? reminderAt : undefined;
  return {
    id: value.id,
    personId: value.personId,
    kind: value.kind === 'payment' ? 'payment' : 'debt',
    amount,
    note: text(value.note),
    at,
    ...(parsedReminder !== undefined ? { reminderAt: parsedReminder } : {}),
  };
}

/** Sổ đã lưu; thiếu hay hỏng thì là sổ trống. Dòng ghi của người không còn trong sổ thì bỏ. */
export function readBook(value: PreferenceValue | undefined): Book {
  if (!isObject(value)) return emptyBook;
  const people = Array.isArray(value.people) ? value.people.map(parsePerson).filter((p): p is Person => p !== null) : [];
  const ids = new Set(people.map((person) => person.id));
  const entries = Array.isArray(value.entries) ? value.entries.map(parseEntry).filter((e): e is Entry => e !== null && ids.has(e.personId)) : [];
  return { people, entries };
}

export function entriesOf(book: Book, personId: string): readonly Entry[] {
  return book.entries.filter((entry) => entry.personId === personId);
}

export function balanceOfPerson(book: Book, personId: string): number {
  return balanceOf(entriesOf(book, personId));
}

export type PersonSummary = { person: Person; balance: number; entries: readonly Entry[] };

/** Người trong một chiều còn số dư khác 0, nhiều tiền trước (mockup: "Xếp theo số tiền"). */
export function openPeople(book: Book, direction: Direction): PersonSummary[] {
  return book.people
    .filter((person) => person.direction === direction)
    .map((person) => {
      const entries = entriesOf(book, person.id);
      return { person, balance: balanceOf(entries), entries };
    })
    .filter((item) => item.balance !== 0)
    .sort((a, b) => b.balance - a.balance || a.person.name.localeCompare(b.person.name, 'vi'));
}

/** Tổng đang nợ trong một chiều (AC 2). */
export function directionTotal(book: Book, direction: Direction): BookTotal {
  return bookTotal(openPeople(book, direction).map((item) => item.balance));
}

/** Số người đang có nợ ở cả hai chiều; giới hạn bản miễn phí đếm theo số này (AC 5). */
export function activePeopleCount(book: Book): number {
  return book.people.filter((person) => balanceOfPerson(book, person.id) !== 0).length;
}

/** Tìm người cùng chiều theo tên, không phân biệt hoa thường và khoảng trắng thừa. */
export function findPerson(book: Book, direction: Direction, name: string): Person | undefined {
  const key = name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('vi');
  return book.people.find((person) => person.direction === direction && person.name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('vi') === key);
}

export function addEntry(book: Book, entry: Entry, person?: Person): Book {
  const people = person && !book.people.some((item) => item.id === person.id) ? [...book.people, person] : book.people;
  return { people, entries: [...book.entries, entry] };
}

export function removeEntry(book: Book, entryId: string): Book {
  return { ...book, entries: book.entries.filter((entry) => entry.id !== entryId) };
}

/** Đặt lại một dòng ghi đã xóa về đúng vị trí cũ (hoàn tác, AC 4). */
export function restoreEntry(book: Book, entry: Entry, index: number): Book {
  if (book.entries.some((item) => item.id === entry.id)) return book;
  const entries = [...book.entries];
  entries.splice(Math.min(Math.max(index, 0), entries.length), 0, entry);
  return { ...book, entries };
}

/** Cập nhật hoặc xóa lịch nhắc thông báo cho một khoản nợ cụ thể. */
export function setEntryReminder(book: Book, entryId: string, reminderAt: number | undefined): Book {
  return {
    ...book,
    entries: book.entries.map((entry) => {
      if (entry.id !== entryId) return entry;
      if (reminderAt === undefined) {
        const { reminderAt: _removed, ...rest } = entry;
        return rest;
      }
      return { ...entry, reminderAt };
    }),
  };
}

/** Mã thông báo hệ điều hành cho một khoản nợ. */
export function entryReminderId(entryId: string): string {
  return `so-no:${entryId}`;
}

const pad = (n: number) => String(n).padStart(2, '0');
/** `02/11` theo giờ máy. */
export function dayLabel(ms: number): string {
  const date = new Date(ms);
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}`;
}

export function sameDay(a: number, b: number): boolean {
  const x = new Date(a);
  const y = new Date(b);
  return x.getFullYear() === y.getFullYear() && x.getMonth() === y.getMonth() && x.getDate() === y.getDate();
}

/** Dòng phụ dưới tên người trong danh sách nợ, theo lần ghi gần nhất. */
export function personCaption(entries: readonly Entry[], now: number): string {
  const last = [...entries].sort((a, b) => b.at - a.at)[0];
  if (!last) return '';
  const amount = formatMoney(last.amount);
  if (last.kind === 'payment') return t('modules.so-no.caption.paid', { amount, date: dayLabel(last.at) });
  if (sameDay(last.at, now)) return t('modules.so-no.caption.today', { amount });
  return t('modules.so-no.caption.last', { date: dayLabel(last.at), count: entries.length });
}

/** Các lần ghi trong ngày `now` của một chiều, mới nhất trước. */
export function todayEntries(book: Book, direction: Direction, now: number): { entry: Entry; person: Person }[] {
  const people = new Map(book.people.filter((person) => person.direction === direction).map((person) => [person.id, person]));
  return book.entries
    .filter((entry) => people.has(entry.personId) && sameDay(entry.at, now))
    .sort((a, b) => b.at - a.at)
    .map((entry) => ({ entry, person: people.get(entry.personId) as Person }));
}

/** Lời nhắc điền sẵn tên và số dư (AC 3); người dùng sửa được trước khi gửi. */
export function reminderMessage(name: string, balance: number): string {
  return t('modules.so-no.remind.message', { name: name.trim(), amount: formatMoney(balance) });
}

/**
 * Giấy nhắc nợ in PDF kèm mã VietQR (US-15): mỗi lần ghi nợ một dòng, mỗi lần trả một khoản trừ, nên tổng in trên
 * giấy và số tiền trong mã đúng bằng số dư.
 */
export function reminderDocument(person: Person, entries: readonly Entry[], now: number): BusinessDocument {
  const sorted = [...entries].sort((a, b) => a.at - b.at);
  const label = (entry: Entry, key: 'modules.so-no.document.debt' | 'modules.so-no.document.payment') =>
    t(key, { date: dayLabel(entry.at), note: entry.note.trim() }).replace(/\s*·\s*$/, '');
  const date = new Date(now);
  return {
    kind: 'debt',
    number: `${pad(date.getDate())}${pad(date.getMonth() + 1)}`,
    issuedAt: now,
    customer: person.name,
    lines: sorted.filter((entry) => entry.kind === 'debt').map((entry) => ({ name: label(entry, 'modules.so-no.document.debt'), quantity: 1, amount: entry.amount })),
    adjustments: sorted.filter((entry) => entry.kind === 'payment').map((entry) => ({ label: label(entry, 'modules.so-no.document.payment'), amount: -entry.amount })),
    note: t('modules.so-no.document.note'),
  };
}

/** Ô ngày mặc định: hôm nay dạng `11/12/2026`. */
export function dateText(ms: number): string {
  const date = new Date(ms);
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}

/** Ô giờ mặc định dạng `09:00`. */
export function timeText(ms: number): string {
  const date = new Date(ms);
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Nhãn ngày giờ ngắn gọn dạng `12/12 · 09:00`. */
export function dateTimeLabel(ms: number): string {
  return `${dayLabel(ms)} · ${timeText(ms)}`;
}

/** Mốc mặc định khi bật nhắc nợ: ngày mai lúc 09:00 theo giờ máy. */
export function defaultReminderAt(now: number, daysAhead = 1, hour = 9, minute = 0): number {
  const base = new Date(now);
  return new Date(base.getFullYear(), base.getMonth(), base.getDate() + daysAhead, hour, minute, 0, 0).getTime();
}

/**
 * Đọc ô ngày (`dd/mm/yyyy` hoặc `dd/mm`) và ô giờ (`HH:mm`). Không hợp lệ thì trả `null`.
 */
export function parseDateTimeText(dateStr: string, timeStr: string, now: number): number | null {
  const dMatch = /^\s*(\d{1,2})\s*\/\s*(\d{1,2})(?:\s*\/\s*(\d{4}))?\s*$/.exec(dateStr);
  const tMatch = /^\s*(\d{1,2})\s*:\s*(\d{2})\s*$/.exec(timeStr);
  if (!dMatch || !tMatch) return null;
  const day = Number(dMatch[1]);
  const month = Number(dMatch[2]);
  const year = dMatch[3] ? Number(dMatch[3]) : new Date(now).getFullYear();
  const hour = Number(tMatch[1]);
  const minute = Number(tMatch[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  const date = new Date(year, month - 1, day, hour, minute, 0, 0);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return date.getTime();
}

/**
 * Đọc ô ngày `dd/mm/yyyy` hoặc `dd/mm` (năm của `now`). Hôm nay thì giữ đúng giờ `now` để thứ tự ghi trong ngày
 * đúng; ngày khác lấy giữa trưa. Ngày không có thật thì `null`.
 */
export function parseDateText(text: string, now: number): number | null {
  const match = /^\s*(\d{1,2})\s*\/\s*(\d{1,2})(?:\s*\/\s*(\d{4}))?\s*$/.exec(text);
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = match[3] ? Number(match[3]) : new Date(now).getFullYear();
  const date = new Date(year, month - 1, day, 12);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return sameDay(date.getTime(), now) ? now : date.getTime();
}
