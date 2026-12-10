import { syncOwnedPacks, unavailablePurchaseClient, type PurchaseClient } from '@/core/purchases';

const withOwned = (owned: PurchaseClient['owned']): PurchaseClient => ({ ...unavailablePurchaseClient, owned });

describe('Đối chiếu gói với store (US-11, AC 5)', () => {
  it('store trả lời thì ghi đè bộ đệm, kể cả khi không còn gói nào', async () => {
    const grant = jest.fn();
    await syncOwnedPacks(withOwned(async () => ['seller']), grant);
    await syncOwnedPacks(withOwned(async () => []), grant);
    expect(grant.mock.calls).toEqual([[['seller']], [[]]]);
  });

  it('mất mạng hoặc chưa nối store thì giữ bộ đệm', async () => {
    const grant = jest.fn();
    await syncOwnedPacks(unavailablePurchaseClient, grant);
    await syncOwnedPacks(withOwned(async () => Promise.reject(new Error('offline'))), grant);
    expect(grant).not.toHaveBeenCalled();
  });

  it('chưa nối store: không giá, mua và khôi phục báo chưa kết nối', async () => {
    expect(await unavailablePurchaseClient.prices()).toEqual({});
    expect(await unavailablePurchaseClient.purchase('seller')).toEqual({ kind: 'unavailable' });
    expect(await unavailablePurchaseClient.restore()).toEqual({ kind: 'unavailable' });
  });
});
