// Bản ghi đã lưu (US-08). Danh sách giữ trong bộ nhớ để màn hình đọc đồng bộ; mọi thay đổi ghi xuống
// SQLite theo thứ tự (src/core/storage.ts). Kết quả không lưu cứng: màn tính tính lại từ `inputs` bằng
// bảng phí hiện hành. `headline` là con số chính lúc lưu, dùng để so chênh lệch khi bảng phí đổi (AC 3).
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
  /** Thời điểm tạo, mili giây. */
  createdAt: number;
  /** Thời điểm sửa cuối, mili giây. Danh sách xếp theo mốc này, mới trước. */
  savedAt: number;
  /** Phiên bản bảng phí lúc lưu; chỉ có ở module dùng bảng phí. */
  feeVersion?: number;
  /** Đầy đủ số đã nhập, theo khóa trường của module. */
  inputs: Readonly<Record<string, RecordValue>>;
  headline: RecordHeadline;
};

/** Phần màn tính cung cấp khi lưu; mã và mốc thời gian do kho đặt. */
export type RecordDraft = Pick<SavedRecord, 'moduleId' | 'name' | 'detail' | 'feeVersion' | 'inputs' | 'headline'>;

/** Nơi ghi bản ghi lâu dài. App dùng SQLite; test dùng bộ nhớ. */
export interface RecordPersistence {
  loadAll(): Promise<SavedRecord[]>;
  put(record: SavedRecord): Promise<void>;
  delete(id: string): Promise<void>;
}

export interface RecordStore {
  /** Nạp bản ghi đã lưu trên máy. Gọi khi mở app. */
  load(): Promise<void>;
  /** Mọi bản ghi, sửa gần nhất trước. Giữ cùng mảng khi không đổi. */
  list(): readonly SavedRecord[];
  /** Các bản ghi mới nhất, mới trước. */
  listRecent(limit: number): readonly SavedRecord[];
  get(id: string): SavedRecord | undefined;
  /** Báo khi danh sách đổi; trả hàm hủy đăng ký. */
  subscribe(listener: () => void): () => void;
  create(draft: RecordDraft): SavedRecord;
  /** Lưu đè: giữ mã và thời điểm tạo. */
  update(id: string, draft: RecordDraft): SavedRecord | undefined;
  rename(id: string, name: string): SavedRecord | undefined;
  duplicate(id: string, name: string): SavedRecord | undefined;
  /** Xóa và trả bản ghi để hoàn tác bằng `restore`. */
  remove(id: string): SavedRecord | undefined;
  restore(record: SavedRecord): void;
  /** Thay toàn bộ danh sách: khôi phục từ tệp, xóa toàn bộ dữ liệu (US-12). */
  replaceAll(records: readonly SavedRecord[]): void;
  /** Chờ mọi lần ghi xuống máy xong. */
  flush(): Promise<void>;
}

type Options = {
  persistence: RecordPersistence;
  now: () => number;
  newId?: () => string;
};

let counter = 0;
function defaultId(): string {
  counter = (counter + 1) % 1_000_000;
  return `${Date.now().toString(36)}-${counter.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

const newestFirst = (a: SavedRecord, b: SavedRecord) => b.savedAt - a.savedAt || b.createdAt - a.createdAt;

export function createRecordStore({ persistence, now, newId = defaultId }: Options): RecordStore {
  const records = new Map<string, SavedRecord>();
  const listeners = new Set<() => void>();
  let sorted: readonly SavedRecord[] | null = null;
  const recent = new Map<number, readonly SavedRecord[]>();
  let writes: Promise<void> = Promise.resolve();
  let loading: Promise<void> | null = null;
  // Danh sách đã bị thay toàn bộ: bản ghi nạp muộn từ máy không được trộn lại.
  let replaced = false;

  const changed = () => {
    sorted = null;
    recent.clear();
    listeners.forEach((listener) => listener());
  };

  // Ghi theo đúng thứ tự thao tác; một lần ghi lỗi không chặn các lần sau.
  const write = (task: () => Promise<void>) => {
    writes = writes.then(task).catch(() => {
      // Không ghi được: bản ghi vẫn còn trong phiên; lần ghi sau của cùng bản ghi sẽ thử lại.
    });
  };

  const put = (record: SavedRecord) => {
    records.set(record.id, record);
    changed();
    write(() => persistence.put(record));
    return record;
  };

  const list = () => {
    sorted ??= [...records.values()].sort(newestFirst);
    return sorted;
  };

  return {
    load() {
      loading ??= (async () => {
        try {
          const stored = await persistence.loadAll();
          if (replaced) return;
          // Bản ghi tạo trong phiên trước khi nạp xong được giữ.
          for (const record of stored) if (!records.has(record.id)) records.set(record.id, record);
          changed();
        } catch {
          // Không đọc được bộ nhớ: chạy tiếp với danh sách trong phiên.
        }
      })();
      return loading;
    },
    list,
    listRecent(limit) {
      let items = recent.get(limit);
      if (!items) {
        items = list().slice(0, limit);
        recent.set(limit, items);
      }
      return items;
    },
    get: (id) => records.get(id),
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    create(draft) {
      const time = now();
      return put({ ...draft, name: draft.name.trim(), id: newId(), createdAt: time, savedAt: time });
    },
    update(id, draft) {
      const current = records.get(id);
      if (!current) return undefined;
      return put({ ...draft, name: draft.name.trim(), id, createdAt: current.createdAt, savedAt: now() });
    },
    rename(id, name) {
      const current = records.get(id);
      if (!current) return undefined;
      return put({ ...current, name: name.trim(), savedAt: now() });
    },
    duplicate(id, name) {
      const current = records.get(id);
      if (!current) return undefined;
      const time = now();
      return put({ ...current, id: newId(), name: name.trim(), createdAt: time, savedAt: time });
    },
    remove(id) {
      const current = records.get(id);
      if (!current) return undefined;
      records.delete(id);
      changed();
      write(() => persistence.delete(id));
      return current;
    },
    restore(record) {
      put(record);
    },
    replaceAll(next) {
      replaced = true;
      const keep = new Set(next.map((record) => record.id));
      // Xóa cả bản ghi trên máy chưa kịp nạp: đọc lại danh sách đã lưu rồi xóa phần không còn.
      write(async () => {
        const stored = await persistence.loadAll();
        for (const record of stored) if (!keep.has(record.id)) await persistence.delete(record.id);
      });
      records.clear();
      for (const record of next) records.set(record.id, record);
      changed();
      for (const record of next) write(() => persistence.put(record));
    },
    flush: () => writes,
  };
}

const isRecordValue = (value: unknown): value is RecordValue =>
  typeof value === 'string' || typeof value === 'boolean' || (typeof value === 'number' && Number.isFinite(value));

/** Đọc một bản ghi từ dữ liệu ngoài (tệp sao lưu); sai cấu trúc thì trả `null`. */
export function parseSavedRecord(value: unknown): SavedRecord | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  const { id, moduleId, name, detail, createdAt, savedAt, feeVersion, inputs, headline } = raw;
  if (typeof id !== 'string' || id === '' || typeof moduleId !== 'string' || moduleId === '' || typeof name !== 'string') return null;
  if (!Number.isInteger(createdAt) || !Number.isInteger(savedAt)) return null;
  if (detail !== undefined && typeof detail !== 'string') return null;
  if (feeVersion !== undefined && !Number.isInteger(feeVersion)) return null;
  if (typeof inputs !== 'object' || inputs === null || Array.isArray(inputs)) return null;
  if (!Object.values(inputs).every(isRecordValue)) return null;
  if (typeof headline !== 'object' || headline === null) return null;
  const { value: amount, kind } = headline as { value?: unknown; kind?: unknown };
  if (!Number.isInteger(amount) || (kind !== 'profit' && kind !== 'amount')) return null;
  return {
    id,
    moduleId,
    name,
    ...(typeof detail === 'string' ? { detail } : {}),
    ...(typeof feeVersion === 'number' ? { feeVersion } : {}),
    inputs: { ...(inputs as Record<string, RecordValue>) },
    headline: { value: amount as number, kind },
    createdAt: createdAt as number,
    savedAt: savedAt as number,
  };
}

/** Lưu trong bộ nhớ: cho test và khi không mở được cơ sở dữ liệu. */
export function createMemoryRecordPersistence(initial: readonly SavedRecord[] = []): RecordPersistence {
  const rows = new Map(initial.map((record) => [record.id, record]));
  return {
    loadAll: async () => [...rows.values()],
    put: async (record) => {
      rows.set(record.id, record);
    },
    delete: async (id) => {
      rows.delete(id);
    },
  };
}

/** Kho đã có sẵn bản ghi, đọc được ngay không cần `load`. Dùng trong test. */
export function createMemoryRecordStore(initial: readonly SavedRecord[] = [], now: () => number = Date.now): RecordStore {
  const store = createRecordStore({ persistence: createMemoryRecordPersistence(initial), now });
  initial.forEach((record) => store.restore(record));
  return store;
}

// Bỏ dấu tiếng Việt bằng bảng tra, không dựa vào `String.normalize` của từng bộ máy JS.
const FOLD: Readonly<Record<string, string>> = (() => {
  const groups: Record<string, string> = {
    a: 'àáạảãâầấậẩẫăằắặẳẵ',
    e: 'èéẹẻẽêềếệểễ',
    i: 'ìíịỉĩ',
    o: 'òóọỏõôồốộổỗơờớợởỡ',
    u: 'ùúụủũưừứựửữ',
    y: 'ỳýỵỷỹ',
    d: 'đ',
  };
  const map: Record<string, string> = {};
  for (const [base, chars] of Object.entries(groups)) for (const ch of chars) map[ch] = base;
  return map;
})();

/** Chữ thường, bỏ dấu, gộp khoảng trắng: "Áo  Thun" → "ao thun". */
export function foldSearchText(text: string): string {
  let out = '';
  for (const ch of text.toLowerCase()) out += FOLD[ch] ?? ch;
  // Dấu tổ hợp (khi chuỗi gõ ở dạng tách dấu) bị bỏ.
  return out.replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
}

/** Ô tìm kiếm lọc theo tên, không phân biệt hoa thường và dấu (AC 6). */
export function matchesRecordName(name: string, query: string): boolean {
  const q = foldSearchText(query);
  return q === '' || foldSearchText(name).includes(q);
}
