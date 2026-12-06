// Bảng phí cập nhật từ xa (US-10). Bản đóng gói sẵn dùng được ngay khi chưa có mạng (AC 1); khi mở app,
// nếu lần kiểm gần nhất đã quá 24 giờ thì tải bản mới ở nền (AC 2, AC 4). Tệp sai lược đồ hoặc phiên bản
// thấp hơn bị bỏ qua và ghi `fee_config_rejected` (AC 3). Nhà cung cấp hosting chưa chốt: chỉ dùng `fetch`
// tới một URL đặt được, không cài SDK nào.
import type { Analytics } from '@/core/analytics';
import type { FeeNotice } from '@/core/fee-notice';
import { parseFeeTable, type FeeRule, type FeeTable } from '@/core/fee-table';

export const FEE_CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000;
/** Số thay đổi gần đây giữ lại cho màn Bảng phí. */
export const FEE_CHANGES_KEPT = 30;
const STATE_KEY = 'fees.state';

/** Một dòng phí đổi mức giữa hai phiên bản (AC 6). */
export type FeeChange = {
  /** Phiên bản bảng phí mang thay đổi này. */
  version: number;
  platformId: string;
  platformName: string;
  code: string;
  name: string;
  /** Ngày áp dụng mức mới, `YYYY-MM-DD`. */
  effectiveFrom: string;
  /** Mức cũ; `null` khi là loại phí mới. */
  before: FeeRule | null;
  after: FeeRule;
};

export type FeeState = {
  table: FeeTable;
  /** Lần gần nhất máy chủ trả lời, mili giây; `null` khi chưa lần nào. */
  checkedAt: number | null;
  /** Mới trước. */
  changes: readonly FeeChange[];
  /** Dải báo Trang chủ khi bản mới đổi mức phí. */
  notice: FeeNotice | null;
};

/** Kết quả một lần kiểm bản mới. */
export type FeeRefreshOutcome =
  /** Chưa đến hạn kiểm. */
  | 'skipped'
  /** Chưa đặt URL cấu hình. */
  | 'disabled'
  /** Không tải được (mất mạng, máy chủ lỗi). */
  | 'offline'
  /** Máy chủ có đúng bản đang dùng. */
  | 'unchanged'
  | 'updated'
  | 'rejected';

/** Tải nội dung tệp cấu hình. Ném lỗi khi không tải được. */
export type FeeFetcher = (url: string) => Promise<string>;

export interface KeyValueStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
}

export interface FeeConfig {
  getState(): FeeState;
  subscribe(listener: () => void): () => void;
  /** Nạp bản đã lưu rồi kiểm bản mới nếu đến hạn. Gọi khi mở app; không chặn giao diện. */
  start(): Promise<FeeRefreshOutcome>;
  /** Kiểm bản mới. `force` khi người dùng kéo để làm mới ở màn Bảng phí. */
  refresh(options?: { force?: boolean }): Promise<FeeRefreshOutcome>;
}

export function shouldCheckFees(checkedAt: number | null, now: number, force: boolean): boolean {
  if (force || checkedAt === null) return true;
  // Giờ máy bị chỉnh lùi: không tin mốc cũ.
  if (now < checkedAt) return true;
  return now - checkedAt >= FEE_CHECK_INTERVAL_MS;
}

export type RemoteFeeResult =
  | { status: 'accepted'; table: FeeTable }
  | { status: 'same' }
  | { status: 'rejected'; reason: 'schema' | 'version' };

/** Kiểm tệp tải về so với bản đang dùng. */
export function acceptRemoteFeeTable(current: FeeTable, payload: string): RemoteFeeResult {
  let table: FeeTable;
  try {
    table = parseFeeTable(JSON.parse(payload));
  } catch {
    return { status: 'rejected', reason: 'schema' };
  }
  if (table.version < current.version) return { status: 'rejected', reason: 'version' };
  if (table.version === current.version) return { status: 'same' };
  return { status: 'accepted', table };
}

function sameRate(a: FeeRule, b: FeeRule): boolean {
  if (a.type === 'percent' && b.type === 'percent') return a.rate === b.rate && a.base === b.base && a.cap === b.cap;
  if (a.type === 'fixed' && b.type === 'fixed') return a.amount === b.amount;
  return false;
}

/** Những dòng phí đổi mức (hoặc mới có) từ `prev` sang `next`, theo thứ tự trong `next`. */
export function diffFeeTables(prev: FeeTable, next: FeeTable): FeeChange[] {
  const changes: FeeChange[] = [];
  for (const platform of next.platforms) {
    const old = prev.platforms.find((p) => p.id === platform.id);
    for (const rule of platform.fees) {
      const before = old?.fees.find((f) => f.code === rule.code) ?? null;
      if (before && sameRate(before, rule)) continue;
      changes.push({
        version: next.version,
        platformId: platform.id,
        platformName: platform.name,
        code: rule.code,
        name: rule.name,
        effectiveFrom: rule.effectiveFrom,
        before,
        after: rule,
      });
    }
  }
  return changes;
}

function noticeFor(changes: readonly FeeChange[], now: number): FeeNotice | null {
  if (changes.length === 0) return null;
  const platforms = [...new Set(changes.map((c) => c.platformName))];
  return { platform: platforms.join(', '), changedAt: now };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Đọc lại trạng thái đã lưu; phần hỏng thì bỏ, bảng phí cũ hơn bản đóng gói thì dùng bản đóng gói. */
function restoreState(raw: string | null, bundled: FeeTable): FeeState | null {
  if (raw === null) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(value)) return null;
  let table = bundled;
  try {
    const stored = parseFeeTable(value.table);
    if (stored.version >= bundled.version) table = stored;
  } catch {
    // Giữ bản đóng gói.
  }
  const checkedAt = typeof value.checkedAt === 'number' && Number.isFinite(value.checkedAt) ? value.checkedAt : null;
  // Thay đổi và dải báo do chính app ghi; chỉ kiểm hình dạng tối thiểu.
  const changes = Array.isArray(value.changes) ? (value.changes.filter(isRecord) as unknown as FeeChange[]) : [];
  const notice =
    isRecord(value.notice) && typeof value.notice.platform === 'string' && typeof value.notice.changedAt === 'number'
      ? { platform: value.notice.platform, changedAt: value.notice.changedAt }
      : null;
  return { table, checkedAt, changes, notice };
}

/** Tải tệp cấu hình bằng `fetch`, hết giờ sau `timeoutMs`. Mã HTTP lỗi coi như không tải được. */
export function createHttpFeeFetcher(timeoutMs = 15000): FeeFetcher {
  return async (url) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' }, cache: 'no-store' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.text();
    } finally {
      clearTimeout(timer);
    }
  };
}

export function createMemoryKeyValueStore(initial: Readonly<Record<string, string>> = {}): KeyValueStore {
  const data = new Map(Object.entries(initial));
  return {
    get: async (key) => data.get(key) ?? null,
    set: async (key, value) => {
      data.set(key, value);
    },
  };
}

type Options = {
  bundled: FeeTable;
  storage: KeyValueStore;
  fetcher: FeeFetcher;
  /** URL tệp cấu hình; rỗng thì không kiểm bản mới. */
  url: string;
  now: () => number;
  analytics: Analytics;
};

export function createFeeConfig({ bundled, storage, fetcher, url, now, analytics }: Options): FeeConfig {
  let state: FeeState = { table: bundled, checkedAt: null, changes: [], notice: null };
  const listeners = new Set<() => void>();
  let loading: Promise<void> | null = null;
  let checking: Promise<FeeRefreshOutcome> | null = null;

  const setState = (next: FeeState) => {
    state = next;
    listeners.forEach((listener) => listener());
  };

  const persist = async () => {
    try {
      await storage.set(STATE_KEY, JSON.stringify(state));
    } catch {
      // Không lưu được thì lần mở sau dùng bản cũ hơn; bản đang dùng vẫn đúng.
    }
  };

  const load = () => {
    loading ??= (async () => {
      try {
        const restored = restoreState(await storage.get(STATE_KEY), bundled);
        if (restored) setState(restored);
      } catch {
        // Không đọc được bộ nhớ: chạy tiếp với bản đóng gói (AC 1).
      }
    })();
    return loading;
  };

  const check = async (force: boolean): Promise<FeeRefreshOutcome> => {
    await load();
    if (url === '') return 'disabled';
    if (!shouldCheckFees(state.checkedAt, now(), force)) return 'skipped';
    let payload: string;
    try {
      payload = await fetcher(url);
    } catch {
      return 'offline';
    }
    const checkedAt = now();
    const result = acceptRemoteFeeTable(state.table, payload);
    if (result.status === 'rejected') {
      // Chỉ lý do, không nội dung tệp (quy tắc 6).
      analytics.track('fee_config_rejected', { reason: result.reason });
      setState({ ...state, checkedAt });
    } else if (result.status === 'same') {
      setState({ ...state, checkedAt });
    } else {
      const changes = diffFeeTables(state.table, result.table);
      setState({
        table: result.table,
        checkedAt,
        changes: [...changes, ...state.changes].slice(0, FEE_CHANGES_KEPT),
        notice: noticeFor(changes, checkedAt) ?? state.notice,
      });
    }
    await persist();
    return result.status === 'accepted' ? 'updated' : result.status === 'same' ? 'unchanged' : 'rejected';
  };

  const refresh: FeeConfig['refresh'] = ({ force = false } = {}) => {
    checking ??= check(force).finally(() => {
      checking = null;
    });
    return checking;
  };

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    start: () => refresh(),
    refresh,
  };
}
