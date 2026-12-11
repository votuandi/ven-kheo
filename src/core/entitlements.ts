// Lớp quyền duy nhất quyết định tính năng trả phí (quy tắc 9). Màn hình hỏi lớp này, không tự kiểm gói.
// Gói đã mua lưu đệm trong cài đặt trên máy (SQLite) để dùng khi mất mạng (US-11, AC 5). Mua, khôi phục và
// đối chiếu với store (src/core/purchases.ts, màn Mua gói) gọi `grant` với các gói store trả về.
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
  | 'backupExport'
  /** Bỏ dòng "Tạo bằng Vén Khéo" và in logo riêng trên chứng từ PDF (US-15). */
  | 'documentBranding';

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
  /** Sản phẩm nâng gói Người bán lên Trọn bộ (AC 10); không có thì không bán nâng cấp. */
  upgrade?: { productId: string };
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
  const upgrade = raw.upgrade as { productId?: unknown } | undefined;
  if (upgrade !== undefined && (typeof upgrade?.productId !== 'string' || upgrade.productId === '')) return null;
  const parsed: PurchaseConfig = { version, placeholder, freeRecordLimit, packs: { seller, all } };
  if (typeof upgrade?.productId === 'string') parsed.upgrade = { productId: upgrade.productId };
  return parsed;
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

/** Lựa chọn mua: một trong hai gói, hoặc nâng gói Người bán lên Trọn bộ (AC 10). */
export type PurchaseOption = PackId | 'upgrade';

/** Lựa chọn mua bày trên màn Mua gói theo gói đã có: chưa mua thì hai gói, có Người bán thì nâng cấp, có Trọn bộ thì không còn gì. */
export function purchaseOptionsFor(config: PurchaseConfig, owned: readonly PackId[]): readonly PurchaseOption[] {
  if (owned.includes('all')) return [];
  if (owned.includes('seller')) return config.upgrade ? ['upgrade'] : ['all'];
  return packIds;
}

/** Gói nhận được khi mua một lựa chọn. */
export function packForOption(option: PurchaseOption): PackId {
  return option === 'upgrade' ? 'all' : option;
}

/**
 * Gói mở riêng một tính năng; tính năng không có ở đây mở với bất kỳ gói nào. Chứng từ PDF thuộc gói Thợ và dịch
 * vụ (US-15); gói này chưa có trong cấu hình bán (src/core/purchase-config.ts), nên hiện chỉ Trọn bộ mở. Thêm gói
 * Thợ và dịch vụ vào đây khi bán gói đó.
 */
const FEATURE_PACKS: Partial<Record<PaidFeature, readonly PackId[]>> = { documentBranding: ['all'] };

/** Tính năng trả phí: mở với bất kỳ gói nào (US-11, AC 6; mockup 11), trừ tính năng gắn với gói riêng. */
export function hasFeature(owned: readonly PackId[], feature: PaidFeature): boolean {
  const packs = FEATURE_PACKS[feature];
  return packs ? owned.some((pack) => packs.includes(pack)) : owned.length > 0;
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
  /** Lựa chọn mua còn lại với các gói đang có (AC 10). */
  purchaseOptions(): readonly PurchaseOption[];
  /** Ghi các gói đã mua vào bộ đệm trên máy, thay danh sách cũ. Gọi sau khi mua, khôi phục, đối chiếu với store. */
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

/** Mọi gói, dùng khi mở khóa toàn bộ lúc phát triển. */
const allPacks: readonly PackId[] = packIds;

/**
 * Mở khóa mọi tính năng trả phí trong bản phát triển để kiểm thử trước khi làm mua gói (quyết định của chủ dự án,
 * 2026-12-10). Chỉ bật khi `__DEV__`; bản release luôn tắt. Đặt `EXPO_PUBLIC_VENKHEO_UNLOCK_ALL=0` để kiểm màn
 * Mua gói và giới hạn bản miễn phí trong bản phát triển.
 */
export function devUnlockAll(isDev: boolean, flag: string | undefined): boolean {
  return isDev && flag !== '0';
}

export function createEntitlements({
  config = bundledPurchaseConfig,
  cache,
  unlockAll = false,
}: {
  config?: PurchaseConfig;
  cache: Pick<PreferenceStore, 'get' | 'set' | 'subscribe'>;
  /** Coi như đã có mọi gói, không đọc bộ đệm. Chỉ dùng cho bản phát triển (`devUnlockAll`). */
  unlockAll?: boolean;
}): Entitlements {
  let raw: unknown;
  let parsed: readonly PackId[] = [];
  const owned = () => {
    if (unlockAll) return allPacks;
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
    purchaseOptions: () => purchaseOptionsFor(config, owned()),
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
