// Cài đặt nhỏ mà module nhớ cho lần sau (giá công, hệ số, kho vật tư của Giá handmade). Giữ trong bộ nhớ để
// màn hình đọc đồng bộ; mọi thay đổi ghi xuống bảng `settings` của SQLite theo thứ tự, dưới một khóa duy nhất.
import type { KeyValueStore } from '@/core/fee-config';

export type PreferenceValue = null | boolean | number | string | readonly PreferenceValue[] | { readonly [key: string]: PreferenceValue };

export interface PreferenceStore {
  /** Nạp cài đặt đã lưu trên máy. Gọi khi mở app. */
  load(): Promise<void>;
  /** Giá trị đã lưu dưới `key`, `undefined` khi chưa có. Giữ cùng đối tượng khi không đổi. */
  get(key: string): PreferenceValue | undefined;
  set(key: string, value: PreferenceValue): void;
  /** Mọi cài đặt đang có, theo khóa. */
  all(): Readonly<Record<string, PreferenceValue>>;
  /** Thay toàn bộ cài đặt: khôi phục từ tệp, xóa toàn bộ dữ liệu (US-12). */
  replaceAll(values: Readonly<Record<string, PreferenceValue>>): void;
  subscribe(listener: () => void): () => void;
  /** Chờ mọi lần ghi xuống máy xong. */
  flush(): Promise<void>;
}

/** Khóa trong bảng `settings`. */
export const PREFERENCES_KEY = 'preferences';

type Data = Record<string, PreferenceValue>;

function parse(raw: string | null): Data {
  if (raw === null) return {};
  try {
    const value: unknown = JSON.parse(raw);
    return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Data) : {};
  } catch {
    return {};
  }
}

export function createPreferenceStore(storage: KeyValueStore): PreferenceStore {
  let data: Data = {};
  const listeners = new Set<() => void>();
  let loading: Promise<void> | null = null;
  let writing: Promise<void> = Promise.resolve();
  const notify = () => listeners.forEach((listener) => listener());
  // Ghi sau khi nạp xong để không đè mất cài đặt cũ chưa kịp đọc.
  const persist = () => {
    writing = writing
      .then(() => store.load())
      .then(() => storage.set(PREFERENCES_KEY, JSON.stringify(data)))
      .catch(() => {});
  };

  const store: PreferenceStore = {
    load() {
      loading ??= storage
        .get(PREFERENCES_KEY)
        .catch(() => null)
        .then((raw) => {
          // Giá trị đặt trong lúc đang nạp mới hơn bản trên máy.
          data = { ...parse(raw), ...data };
          notify();
        });
      return loading;
    },
    get: (key) => data[key],
    set(key, value) {
      data = { ...data, [key]: value };
      notify();
      persist();
    },
    all: () => data,
    replaceAll(values) {
      // Chờ nạp xong rồi mới thay, để bản trên máy nạp muộn không trộn lại vào dữ liệu mới.
      writing = writing
        .then(() => store.load())
        .then(() => {
          data = { ...values };
          notify();
          return storage.set(PREFERENCES_KEY, JSON.stringify(data));
        })
        .catch(() => {});
      if (loading) {
        // Đã nạp hoặc đang nạp: thay ngay trong bộ nhớ để màn hình vẽ lại tức thì.
        data = { ...values };
        notify();
      }
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    flush: () => writing,
  };
  return store;
}
