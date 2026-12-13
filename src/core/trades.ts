import type { PreferenceStore } from '@/core/preferences';

// Nhóm nghề người dùng chọn ở US-01. Mã nghề ổn định: được lưu trên máy và gửi trong sự kiện đo lường.
export const tradeIds = ['ban-hang', 'quan-an', 'tho', 'lam-ca'] as const;
export type TradeId = (typeof tradeIds)[number];

/**
 * Lựa chọn nghề của người dùng.
 * - `skipped`: bỏ qua màn chọn nghề (hoặc chưa chọn), Trang chủ hiện mọi module đang có.
 * - `chosen`: các nghề đã chọn; có thể chỉ gồm nghề chưa có module.
 */
export type TradeSelection = { kind: 'skipped' } | { kind: 'chosen'; trades: readonly TradeId[] };

export const skippedTrades: TradeSelection = { kind: 'skipped' };

/** Khóa trong cài đặt đã lưu (src/core/preferences.ts). */
export const TRADES_KEY = 'trades';

/** Đọc lựa chọn đã lưu; dữ liệu hỏng hoặc không còn nghề hợp lệ nào thì coi như chưa chọn. */
export function parseTradeSelection(value: unknown): TradeSelection | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const record = value as { kind?: unknown; trades?: unknown };
  if (record.kind === 'skipped') return skippedTrades;
  if (record.kind !== 'chosen' || !Array.isArray(record.trades)) return null;
  const normalized = (record.trades as unknown[]).map((id) => (id === 'handmade' ? 'ban-hang' : id));
  const trades = tradeIds.filter((id) => normalized.includes(id));
  return trades.length > 0 ? { kind: 'chosen', trades } : null;
}

/** Lựa chọn nghề lưu trên máy (US-01, AC 7); Cài đặt sửa lại được (US-12). */
export interface TradeStore {
  /** `null` khi người dùng chưa hoàn tất hay bỏ qua màn Chọn nghề. Giữ cùng đối tượng khi không đổi. */
  get(): TradeSelection | null;
  set(selection: TradeSelection): void;
  subscribe(listener: () => void): () => void;
}

export function createTradeStore(preferences: Pick<PreferenceStore, 'get' | 'set' | 'subscribe'>): TradeStore {
  let raw: unknown;
  let parsed: TradeSelection | null = null;
  return {
    get() {
      const current = preferences.get(TRADES_KEY);
      if (current !== raw) {
        raw = current;
        parsed = parseTradeSelection(current);
      }
      return parsed;
    },
    set(selection) {
      preferences.set(
        TRADES_KEY,
        selection.kind === 'skipped' ? { kind: 'skipped' } : { kind: 'chosen', trades: tradeIds.filter((id) => selection.trades.includes(id)) },
      );
    },
    subscribe: (listener) => preferences.subscribe(listener),
  };
}
