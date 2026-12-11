import {
  ENTITLEMENTS_KEY,
  bundledPurchaseConfig,
  packForOption,
  purchaseOptionsFor,
  createEntitlements,
  createMemoryEntitlements,
  devUnlockAll,
  parseOwnedPacks,
  parsePurchaseConfig,
  recordLimitFor,
  type PurchaseConfig,
} from '@/core/entitlements';
import { createMemoryKeyValueStore } from '@/core/fee-config';
import { createPreferenceStore } from '@/core/preferences';
import { purchaseConfigData } from '@/core/purchase-config';
import { moduleRegistry } from '@/modules';

const config: PurchaseConfig = {
  version: 1,
  placeholder: true,
  freeRecordLimit: 3,
  packs: {
    seller: { productId: 'seller', modules: ['lai-san'] },
    all: { productId: 'all', modules: 'all' },
  },
};

const bundled = purchaseConfigData as { packs: { seller: unknown } };

describe('cấu hình gói', () => {
  it('bản đóng gói đọc được, giới hạn miễn phí 3 bản mỗi module và mã sản phẩm còn là giá trị giữ chỗ', () => {
    expect(bundledPurchaseConfig.freeRecordLimit).toBe(3);
    expect(bundledPurchaseConfig.placeholder).toBe(true);
    expect(bundledPurchaseConfig.packs.seller.productId).toMatch(/^PLACEHOLDER/);
    expect(bundledPurchaseConfig.packs.all.productId).toMatch(/^PLACEHOLDER/);
  });

  it('gói Người bán gồm đúng 4 module của bản 1.0', () => {
    // Module sau bản 1.0 (từ US-13) chỉ thuộc gói Trọn bộ.
    const release1 = ['gia-handmade', 'khuyen-mai', 'lai-san', 'quang-cao'];
    expect([...(bundledPurchaseConfig.packs.seller.modules as string[])].sort()).toEqual(release1);
    for (const id of release1) expect(moduleRegistry.get(id)?.status).toBe('available');
  });

  it('cấu hình sai cấu trúc bị từ chối', () => {
    expect(parsePurchaseConfig(bundled)).not.toBeNull();
    expect(parsePurchaseConfig({ ...bundled, freeRecordLimit: -1 })).toBeNull();
    expect(parsePurchaseConfig({ ...bundled, freeRecordLimit: 2.5 })).toBeNull();
    expect(parsePurchaseConfig({ ...bundled, packs: { seller: bundled.packs.seller } })).toBeNull();
    expect(parsePurchaseConfig(null)).toBeNull();
  });
});

describe('giới hạn bản ghi', () => {
  it('bản miễn phí: mỗi module tối đa theo cấu hình', () => {
    expect(recordLimitFor(config, [], 'lai-san')).toBe(3);
    expect(recordLimitFor({ ...config, freeRecordLimit: 5 }, [], 'lai-san')).toBe(5);
  });

  it('gói Người bán mở module bán hàng, module khác vẫn giới hạn', () => {
    expect(recordLimitFor(config, ['seller'], 'lai-san')).toBeNull();
    expect(recordLimitFor(config, ['seller'], 'gia-von-mon')).toBe(3);
  });

  it('gói Trọn bộ mở mọi module, kể cả module sau này', () => {
    expect(recordLimitFor(config, ['all'], 'gia-von-mon')).toBeNull();
  });

  it('AC1: bản miễn phí lưu được bản thứ 3, không được bản thứ 4', () => {
    const entitlements = createMemoryEntitlements([], config);
    expect(entitlements.canCreateRecord('lai-san', 2)).toBe(true);
    expect(entitlements.canCreateRecord('lai-san', 3)).toBe(false);
    entitlements.grant(['seller']);
    expect(entitlements.canCreateRecord('lai-san', 3)).toBe(true);
  });
});

describe('tính năng trả phí', () => {
  it('bản miễn phí: ảnh có logo, có quảng cáo, không sao lưu', () => {
    const entitlements = createMemoryEntitlements();
    expect(entitlements.has('removeLogo')).toBe(false);
    expect(entitlements.has('noAds')).toBe(false);
    expect(entitlements.has('backupExport')).toBe(false);
  });

  it.each([['seller'], ['all']] as const)('AC6: gói %s tắt quảng cáo, bỏ logo, mở sao lưu', (pack) => {
    const entitlements = createMemoryEntitlements([pack]);
    expect(entitlements.has('noAds')).toBe(true);
    expect(entitlements.has('removeLogo')).toBe(true);
    expect(entitlements.has('backupExport')).toBe(true);
  });
});

describe('chứng từ PDF (US-15)', () => {
  it('bỏ dòng chân trang và in logo riêng chỉ mở với gói có module Thợ và dịch vụ', () => {
    expect(createMemoryEntitlements([]).has('documentBranding')).toBe(false);
    expect(createMemoryEntitlements(['seller']).has('documentBranding')).toBe(false);
    expect(createMemoryEntitlements(['all']).has('documentBranding')).toBe(true);
  });
});

describe('bộ đệm gói đã mua', () => {
  it('AC5: gói đã mua còn nguyên sau khi mở lại app, không cần mạng', async () => {
    const storage = createMemoryKeyValueStore();
    const first = createPreferenceStore(storage);
    await first.load();
    createEntitlements({ cache: first }).grant(['seller']);
    await first.flush();

    const reopened = createPreferenceStore(storage);
    await reopened.load();
    const entitlements = createEntitlements({ cache: reopened });
    expect(entitlements.owned()).toEqual(['seller']);
    expect(entitlements.has('noAds')).toBe(true);
    expect(entitlements.recordLimit('lai-san')).toBeNull();
  });

  it('dữ liệu hỏng hoặc gói lạ thì coi như chưa mua', () => {
    expect(parseOwnedPacks('seller')).toEqual([]);
    expect(parseOwnedPacks({ owned: ['vip', 'all'] })).toEqual(['all']);
    const cache = createPreferenceStore(createMemoryKeyValueStore());
    cache.set(ENTITLEMENTS_KEY, { owned: 'all' });
    expect(createEntitlements({ cache }).owned()).toEqual([]);
  });

  it('báo người nghe khi gói đổi, giữ cùng mảng khi không đổi', () => {
    const entitlements = createMemoryEntitlements();
    const listener = jest.fn();
    entitlements.subscribe(listener);
    const before = entitlements.owned();
    expect(entitlements.owned()).toBe(before);
    entitlements.grant(['all']);
    expect(listener).toHaveBeenCalled();
    expect(entitlements.owned()).toEqual(['all']);
  });
});

describe('Lựa chọn mua (US-11, AC 10)', () => {
  it('chưa mua: hai gói; có Người bán: chỉ nâng cấp; có Trọn bộ: hết', () => {
    expect(purchaseOptionsFor(bundledPurchaseConfig, [])).toEqual(['seller', 'all']);
    expect(purchaseOptionsFor(bundledPurchaseConfig, ['seller'])).toEqual(['upgrade']);
    expect(purchaseOptionsFor(bundledPurchaseConfig, ['all'])).toEqual([]);
    expect(createMemoryEntitlements(['seller']).purchaseOptions()).toEqual(['upgrade']);
  });

  it('cấu hình không có sản phẩm nâng cấp thì bán Trọn bộ', () => {
    expect(purchaseOptionsFor(config, ['seller'])).toEqual(['all']);
  });

  it('nâng cấp cho gói Trọn bộ; mã nâng cấp còn là giá trị giữ chỗ', () => {
    expect(packForOption('upgrade')).toBe('all');
    expect(packForOption('seller')).toBe('seller');
    expect(bundledPurchaseConfig.upgrade?.productId).toMatch(/^PLACEHOLDER/);
    expect(parsePurchaseConfig({ ...(purchaseConfigData as object), upgrade: { productId: '' } })).toBeNull();
  });
});


describe('Mở khóa toàn bộ trong bản phát triển', () => {
  it('chỉ bật ở bản phát triển; EXPO_PUBLIC_VENKHEO_UNLOCK_ALL=0 tắt được', () => {
    expect(devUnlockAll(true, undefined)).toBe(true);
    expect(devUnlockAll(true, '1')).toBe(true);
    expect(devUnlockAll(true, '0')).toBe(false);
    expect(devUnlockAll(false, undefined)).toBe(false);
    expect(devUnlockAll(false, '1')).toBe(false);
  });

  it('mở mọi tính năng, không giới hạn bản ghi, không còn gì để mua, không đổi bộ đệm', () => {
    const cache = createPreferenceStore(createMemoryKeyValueStore());
    const entitlements = createEntitlements({ cache, unlockAll: true });
    expect(entitlements.owned()).toEqual(['seller', 'all']);
    expect(entitlements.owned()).toBe(entitlements.owned());
    expect(entitlements.has('noAds')).toBe(true);
    expect(entitlements.has('removeLogo')).toBe(true);
    expect(entitlements.has('backupExport')).toBe(true);
    expect(entitlements.recordLimit('lai-san')).toBeNull();
    expect(entitlements.canCreateRecord('lai-san', 100)).toBe(true);
    expect(entitlements.purchaseOptions()).toEqual([]);
    expect(cache.get(ENTITLEMENTS_KEY)).toBeUndefined();
  });
});
