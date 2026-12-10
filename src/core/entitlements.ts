// Lớp quyền duy nhất quyết định tính năng trả phí (quy tắc 9). Màn hình hỏi lớp này, không tự kiểm gói.
// Gói đã mua lưu đệm trong cài đặt trên máy (SQLite) để dùng khi mất mạng (US-11, AC 5). Mua, khôi phục và
// đối chiếu với store là US-11 phần 2: phần đó gọi `grant` với các gói store trả về.
import { createMemoryKeyValueStore } from '@/core/fee-config';
import { createPreferenceStore, type PreferenceStore } from '@/core/preferences';
import { purchaseConfigData } from '@/core/purchase-config';

export const packIds = ['seller', 'all'] as const;
/** `seller`: gói Người bán. `all`: gói Trọn bộ. */
export type PackId = (typeof packIds)[number];

export type PaidFeature =
  /** Tắt logo Vén Khéo ở chân ảnh chia sẻ (US-09, AC 5). */
  | 'removeLogo'
  /** Tắt toàn bộ quảng cáo (US-11, AC 6). */
  | 'noAds'
  /** Sao lưu và xuất dữ liệu ra tệp (US-12). */
  | 'backupExport';

export type PackConfig = {
  /** Mã sản phẩm mua một lần trên store. */
  productId: string;
  /** Module được lưu không giới hạn; `all` là mọi module hiện có và sau này. */
  modules: readonly string[] | 'all';
};

export type PurchaseConfig = {
  version: number;
  /** Mã sản phẩm còn là giá trị giữ chỗ: không phát hành. */
  placeholder: boolean;
  /** Số bản ghi tối đa mỗi module ở bản miễn phí. */
  freeRecordLimit: number;
  packs: Readonly<Record<PackId, PackConfig>>;
};

function parsePack(value: unknown): PackConfig | null {
  if (typeof value !== 'object' || value === null) return null;
  const { productId, modules } = value as { productId?: unknown; modules?: unknown };
  if (typeof productId !== 'string' || productId === '') return null;
  if (modules === 'all') return { productId, modules };
  if (!Array.isArray(modules) || !modules.every((id) => typeof id === 'string')) return null;
  return { productId, modules: modules as string[] };
}

/** Đọc cấu hình gói; sai cấu trúc thì trả `null`. */
export function parsePurchaseConfig(value: unknown): PurchaseConfig | null {
  if (typeof value !== 'object' || value === null) return null;
  const raw = value as Record<string, unknown>;
  const { version, placeholder, freeRecordLimit } = raw;
  if (typeof version !== 'number' || typeof placeholder !== 'boolean') return null;
  if (typeof freeRecordLimit !== 'number' || !Number.isInteger(freeRecordLimit) || freeRecordLimit < 0) return null;
  const packs = raw.packs as Record<string, unknown> | undefined;
  const seller = parsePack(packs?.seller);
  const all = parsePack(packs?.all);
  if (!seller || !all) return null;
  return { version, placeholder, freeRecordLimit, packs: { seller, all } };
}

const parsedBundled = parsePurchaseConfig(purchaseConfigData);
if (!parsedBundled) throw new Error('src/core/purchase-config.ts sai cấu trúc');
export const bundledPurchaseConfig: PurchaseConfig = parsedBundled;

/** Số bản ghi tối đa của một module với các gói đang có; `null` là không giới hạn. */
export function recordLimitFor(config: PurchaseConfig, owned: readonly PackId[], moduleId: string): number | null {
  const unlocked = owned.some((pack) => {
    const modules = config.packs[pack].modules;
    return modules === 'all' || modules.includes(moduleId);
  });
  return unlocked ? null : config.freeRecordLimit;
}

/** Tính năng trả phí chung: mở với bất kỳ gói nào (US-11, AC 6; mockup 11). */
export function hasFeature(owned: readonly PackId[], _feature: PaidFeature): boolean {
  return owned.length > 0;
}

export interface Entitlements {
  /** Các gói đã mua, theo bộ đệm trên máy. Giữ cùng mảng khi không đổi. */
  owned(): readonly PackId[];
  /** Báo khi gói đã mua đổi; trả hàm hủy đăng ký. */
  subscribe(listener: () => void): () => void;
  has(feature: PaidFeature): boolean;
  /** Số bản ghi tối đa của module; `null` là không giới hạn. */
  recordLimit(moduleId: string): number | null;
  /** Còn được tạo thêm bản ghi mới khi module đang có `saved` bản ghi. */
  canCreateRecord(moduleId: string, saved: number): boolean;
  /** Ghi các gói đã mua vào bộ đệm trên máy, thay danh sách cũ. US-11 phần 2 gọi sau khi mua, khôi phục, đối chiếu. */
  grant(packs: readonly PackId[]): void;
}

/** Khóa trong cài đặt đã lưu (src/core/preferences.ts). */
export const ENTITLEMENTS_KEY = 'entitlements';

/** Đọc gói đã lưu; dữ liệu hỏng thì coi như chưa mua. */
export function parseOwnedPacks(value: unknown): readonly PackId[] {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return [];
  const owned = (value as { owned?: unknown }).owned;
  if (!Array.isArray(owned)) return [];
  return packIds.filter((id) => owned.includes(id));
}

export function createEntitlements({
  config = bundledPurchaseConfig,
  cache,
}: {
  config?: PurchaseConfig;
  cache: Pick<PreferenceStore, 'get' | 'set' | 'subscribe'>;
}): Entitlements {
  let raw: unknown;
  let parsed: readonly PackId[] = [];
  const owned = () => {
    const current = cache.get(ENTITLEMENTS_KEY);
    if (current !== raw) {
      raw = current;
      parsed = parseOwnedPacks(current);
    }
    return parsed;
  };
  return {
    owned,
    subscribe: (listener) => cache.subscribe(listener),
    has: (feature) => hasFeature(owned(), feature),
    recordLimit: (moduleId) => recordLimitFor(config, owned(), moduleId),
    canCreateRecord(moduleId, saved) {
      const limit = recordLimitFor(config, owned(), moduleId);
      return limit === null || saved < limit;
    },
    grant(packs) {
      cache.set(ENTITLEMENTS_KEY, { owned: packIds.filter((id) => packs.includes(id)) });
    },
  };
}

/** Lớp quyền trong bộ nhớ, cho test. Mặc định là bản miễn phí. */
export function createMemoryEntitlements(owned: readonly PackId[] = [], config: PurchaseConfig = bundledPurchaseConfig): Entitlements {
  const entitlements = createEntitlements({ config, cache: createPreferenceStore(createMemoryKeyValueStore()) });
  if (owned.length > 0) entitlements.grant(owned);
  return entitlements;
}
