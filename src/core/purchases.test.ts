import { createMemoryEntitlements, type PackId } from '@/core/entitlements';
import { syncOwnedPacks, unavailablePurchaseClient, type PurchaseClient } from '@/core/purchases';

const withOwned = (owned: PurchaseClient['owned']): PurchaseClient => ({ ...unavailablePurchaseClient, owned });
const fromStore = (packs: readonly PackId[] | null) => withOwned(async () => packs);

describe('Đối chiếu gói với store (US-11, AC 5)', () => {
  it('store có gói mới thì thêm vào bộ đệm', async () => {
    const entitlements = createMemoryEntitlements();
    await syncOwnedPacks(fromStore(['seller']), entitlements);
    expect(entitlements.owned()).toEqual(['seller']);
    await syncOwnedPacks(fromStore(['all']), entitlements);
    expect(entitlements.owned()).toEqual(['seller', 'all']);
  });

  it('store trả về rỗng khi bộ đệm đã có gói thì giữ gói: gói mua một lần không bị gỡ', async () => {
    const entitlements = createMemoryEntitlements(['seller']);
    await syncOwnedPacks(fromStore([]), entitlements);
    expect(entitlements.owned()).toEqual(['seller']);
    const allOnly = createMemoryEntitlements(['seller', 'all']);
    await syncOwnedPacks(fromStore(['all']), allOnly);
    expect(allOnly.owned()).toEqual(['seller', 'all']);
  });

  it('mất mạng hoặc chưa nối store thì giữ bộ đệm', async () => {
    const entitlements = createMemoryEntitlements(['seller']);
    await syncOwnedPacks(unavailablePurchaseClient, entitlements);
    await syncOwnedPacks(withOwned(async () => Promise.reject(new Error('offline'))), entitlements);
    expect(entitlements.owned()).toEqual(['seller']);
  });

  it('chưa nối store: không giá, mua và khôi phục báo chưa kết nối', async () => {
    expect(await unavailablePurchaseClient.prices()).toEqual({});
    expect(await unavailablePurchaseClient.purchase('seller')).toEqual({ kind: 'unavailable' });
    expect(await unavailablePurchaseClient.restore()).toEqual({ kind: 'unavailable' });
  });
});
