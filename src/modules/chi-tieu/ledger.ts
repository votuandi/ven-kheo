// Đọc và cập nhật sổ Quản lý chi tiêu lưu trong preferences. Hàm thuần.
import type { PreferenceValue } from '@/core/preferences';

import type { ExpenseBook, ExpenseCategory, ExpenseItem, ExpenseTag } from './schema';

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const text = (value: unknown) => (typeof value === 'string' ? value : '');

export const emptyBook: ExpenseBook = { categories: [], tags: [], items: [] };

function parseCategory(value: unknown): ExpenseCategory | null {
  if (!isObject(value) || typeof value.id !== 'string' || text(value.name).trim() === '') return null;
  return { id: value.id, name: text(value.name).trim() };
}

function parseTag(value: unknown): ExpenseTag | null {
  if (!isObject(value) || typeof value.id !== 'string' || text(value.name).trim() === '') return null;
  return { id: value.id, name: text(value.name).trim() };
}

function parseItem(value: unknown): ExpenseItem | null {
  if (!isObject(value) || typeof value.id !== 'string' || text(value.title).trim() === '') return null;
  const { amount, at } = value;
  if (typeof amount !== 'number' || !Number.isSafeInteger(amount) || amount <= 0) return null;
  if (typeof at !== 'number' || !Number.isFinite(at)) return null;
  const rawTags = Array.isArray(value.tagIds) ? value.tagIds.filter((id): id is string => typeof id === 'string') : [];
  return {
    id: value.id,
    title: text(value.title).trim(),
    ...(value.kind === 'income' ? { kind: 'income' as const } : null),
    amount,
    categoryId: text(value.categoryId),
    tagIds: [...new Set(rawTags)],
    note: text(value.note),
    location: text(value.location),
    at,
  };
}

/** Đọc sổ chi tiêu từ preferences; thiếu hay hỏng trả sổ trống. */
export function readBook(value: PreferenceValue | undefined): ExpenseBook {
  if (!isObject(value)) return emptyBook;
  const categories = Array.isArray(value.categories)
    ? value.categories.map(parseCategory).filter((c): c is ExpenseCategory => c !== null)
    : [];
  const tags = Array.isArray(value.tags)
    ? value.tags.map(parseTag).filter((tg): tg is ExpenseTag => tg !== null)
    : [];
  const items = Array.isArray(value.items)
    ? value.items.map(parseItem).filter((it): it is ExpenseItem => it !== null)
    : [];
  return { categories, tags, items };
}

const normalizeName = (name: string) => name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('vi');

export function findCategoryByName(book: ExpenseBook, name: string): ExpenseCategory | undefined {
  const key = normalizeName(name);
  return book.categories.find((c) => normalizeName(c.name) === key);
}

export function findTagByName(book: ExpenseBook, name: string): ExpenseTag | undefined {
  const key = normalizeName(name);
  return book.tags.find((tg) => normalizeName(tg.name) === key);
}

export function addCategory(book: ExpenseBook, category: ExpenseCategory): ExpenseBook {
  if (findCategoryByName(book, category.name)) return book;
  return { ...book, categories: [...book.categories, { ...category, name: category.name.trim() }] };
}

export function removeCategory(book: ExpenseBook, categoryId: string): ExpenseBook {
  return {
    ...book,
    categories: book.categories.filter((c) => c.id !== categoryId),
    items: book.items.map((item) => (item.categoryId === categoryId ? { ...item, categoryId: '' } : item)),
  };
}

export function addTag(book: ExpenseBook, tag: ExpenseTag): ExpenseBook {
  if (findTagByName(book, tag.name)) return book;
  return { ...book, tags: [...book.tags, { ...tag, name: tag.name.trim() }] };
}

export function removeTag(book: ExpenseBook, tagId: string): ExpenseBook {
  return {
    ...book,
    tags: book.tags.filter((tg) => tg.id !== tagId),
    items: book.items.map((item) => ({
      ...item,
      tagIds: item.tagIds.filter((id) => id !== tagId),
    })),
  };
}

export function upsertItem(book: ExpenseBook, item: ExpenseItem): ExpenseBook {
  const exists = book.items.some((existing) => existing.id === item.id);
  const items = exists
    ? book.items.map((existing) => (existing.id === item.id ? item : existing))
    : [...book.items, item];
  return { ...book, items };
}

export function removeItem(book: ExpenseBook, itemId: string): ExpenseBook {
  return { ...book, items: book.items.filter((item) => item.id !== itemId) };
}

export function restoreItem(book: ExpenseBook, item: ExpenseItem, index: number): ExpenseBook {
  if (book.items.some((existing) => existing.id === item.id)) return book;
  const items = [...book.items];
  items.splice(Math.min(Math.max(index, 0), items.length), 0, item);
  return { ...book, items };
}

/** Danh sách khoản thu chi đã lọc theo nhóm và tag, xếp mới nhất trước. */
export function filteredItems(
  book: ExpenseBook,
  { categoryId, tagId }: { categoryId: string | null; tagId: string | null },
): ExpenseItem[] {
  return book.items
    .filter((item) => {
      if (categoryId !== null && item.categoryId !== categoryId) return false;
      if (tagId !== null && !item.tagIds.includes(tagId)) return false;
      return true;
    })
    .sort((a, b) => b.at - a.at);
}
