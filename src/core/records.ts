// Bản ghi đã lưu. Bản hiện tại giữ trong bộ nhớ; US-08 thay bằng SQLite với cùng giao diện.
export type RecordValue = number | string | boolean;

export type RecordHeadline = {
  /** Con số kết quả chính, số nguyên đồng. */
  value: number;
  /** `profit`: lãi/lỗ, hiện kèm dấu. `amount`: một số tiền như giá bán. */
  kind: 'profit' | 'amount';
};

export type SavedRecord = {
  id: string;
  moduleId: string;
  /** Tên người dùng đặt, ví dụ "Áo thun cổ tròn". */
  name: string;
  /** Chi tiết ngắn sau tên module, ví dụ tên sàn. */
  detail?: string;
  /** Thời điểm lưu, mili giây. */
  savedAt: number;
  /** Đầy đủ số đã nhập, theo khóa trường của module. */
  inputs: Readonly<Record<string, RecordValue>>;
  headline: RecordHeadline;
};

export interface RecordStore {
  /** Các bản ghi mới nhất, mới trước. */
  listRecent(limit: number): readonly SavedRecord[];
  get(id: string): SavedRecord | undefined;
  /** Báo khi danh sách đổi; trả hàm hủy đăng ký. */
  subscribe(listener: () => void): () => void;
}

export function createMemoryRecordStore(initial: readonly SavedRecord[] = []): RecordStore & {
  save(record: SavedRecord): void;
} {
  let records = [...initial];
  const listeners = new Set<() => void>();
  const cache = new Map<number, readonly SavedRecord[]>();

  return {
    listRecent(limit) {
      // Giữ cùng một mảng giữa các lần đọc để useSyncExternalStore không vẽ lại vô hạn.
      let list = cache.get(limit);
      if (!list) {
        list = [...records].sort((a, b) => b.savedAt - a.savedAt).slice(0, limit);
        cache.set(limit, list);
      }
      return list;
    },
    get: (id) => records.find((record) => record.id === id),
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    save(record) {
      records = [...records.filter((r) => r.id !== record.id), record];
      cache.clear();
      listeners.forEach((listener) => listener());
    },
  };
}
