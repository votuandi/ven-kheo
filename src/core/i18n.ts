// Khung ngôn ngữ của app. Mọi chuỗi hiển thị nằm trong src/locales/<ngôn ngữ>.json.
// Bản 1.0 chỉ có tiếng Việt; thêm ngôn ngữ bằng cách thêm tệp và khai báo vào `catalogs`.
import { getLocales } from 'expo-localization';

import vi from '@/locales/vi.json';

type Catalog = typeof vi;

/** Đường dẫn chấm tới một chuỗi lá: `'app.name'`. */
type Paths<T> = {
  [K in keyof T & string]: T[K] extends string ? K : `${K}.${Paths<T[K]>}`;
}[keyof T & string];

export type TranslationKey = Paths<Catalog>;
export type TranslationParams = Record<string, string | number>;

const catalogs = { vi } satisfies Record<string, Catalog>;

export type Locale = keyof typeof catalogs;
export const defaultLocale: Locale = 'vi';

function isLocale(code: string): code is Locale {
  return Object.hasOwn(catalogs, code);
}

/** Chọn ngôn ngữ đầu tiên app hỗ trợ trong danh sách ưu tiên của máy; không có thì tiếng Việt. */
export function resolveLocale(languageCodes: readonly (string | null | undefined)[]): Locale {
  for (const code of languageCodes) {
    const base = code?.toLowerCase().split(/[-_]/)[0];
    if (base && isLocale(base)) return base;
  }
  return defaultLocale;
}

function deviceLocale(): Locale {
  try {
    return resolveLocale(getLocales().map((locale) => locale.languageCode));
  } catch {
    return defaultLocale;
  }
}

const locale: Locale = deviceLocale();

export function currentLocale(): Locale {
  return locale;
}

function lookup(catalog: Catalog, key: string): string | undefined {
  let node: unknown = catalog;
  for (const part of key.split('.')) {
    if (typeof node !== 'object' || node === null) return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === 'string' ? node : undefined;
}

/** Chuỗi của `key` trong một bảng cho trước, thay `{ten}` bằng `params.ten`. Hàm thuần, dùng cho test. */
export function translate(catalog: Catalog, key: TranslationKey, params?: TranslationParams): string {
  const text = lookup(catalog, key) ?? lookup(catalogs[defaultLocale], key) ?? key;
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.hasOwn(params, name) ? String(params[name]) : match,
  );
}

/** Chuỗi hiển thị theo ngôn ngữ hiện tại. */
export function t(key: TranslationKey, params?: TranslationParams): string {
  return translate(catalogs[locale], key, params);
}
