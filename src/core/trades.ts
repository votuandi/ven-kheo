// Nhóm nghề người dùng chọn ở US-01. Mã nghề ổn định: được lưu trên máy và gửi trong sự kiện đo lường.
export const tradeIds = ['ban-hang', 'handmade', 'quan-an', 'tho', 'lam-ca'] as const;
export type TradeId = (typeof tradeIds)[number];

/**
 * Lựa chọn nghề của người dùng.
 * - `skipped`: bỏ qua màn chọn nghề (hoặc chưa chọn), Trang chủ hiện mọi module đang có.
 * - `chosen`: các nghề đã chọn; có thể chỉ gồm nghề chưa có module.
 */
export type TradeSelection = { kind: 'skipped' } | { kind: 'chosen'; trades: readonly TradeId[] };

export const skippedTrades: TradeSelection = { kind: 'skipped' };
