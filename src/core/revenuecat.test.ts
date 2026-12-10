import Purchases from 'react-native-purchases';

import { bundledPurchaseConfig } from '@/core/entitlements';
import { createRevenueCatClient, ownedFromCustomerInfo } from '@/core/revenuecat';

jest.mock('react-native-purchases', () => ({
  __esModule: true,
  default: {
    configure: jest.fn(),
    getProducts: jest.fn(),
    purchaseStoreProduct: jest.fn(),
    restorePurchases: jest.fn(),
    getCustomerInfo: jest.fn(),
    PRODUCT_CATEGORY: { NON_SUBSCRIPTION: 'NON_SUBSCRIPTION' },
    PURCHASES_ERROR_CODE: { PURCHASE_CANCELLED_ERROR: '1', PAYMENT_PENDING_ERROR: '20' },
  },
}));

const mocked = jest.mocked(Purchases);
const ids = { seller: bundledPurchaseConfig.packs.seller.productId, all: bundledPurchaseConfig.packs.all.productId };
const info = (...active: string[]) => ({
  entitlements: { active: Object.fromEntries(active.map((id) => [id, {}])), all: {} },
  allPurchasedProductIdentifiers: [] as string[],
});
const bought = (...productIds: string[]) => ({ entitlements: { active: {}, all: {} }, allPurchasedProductIdentifiers: productIds });
const upgradeId = bundledPurchaseConfig.upgrade?.productId ?? '';
const product = (identifier: string, priceString: string) => ({ identifier, priceString });

beforeEach(() => {
  jest.clearAllMocks();
  mocked.getProducts.mockResolvedValue([product(ids.seller, '39.000 ₫'), product(ids.all, '99.000 ₫')] as never);
});

const client = () => createRevenueCatClient({ apiKey: 'test_key', config: bundledPurchaseConfig });

describe('RevenueCat (US-11)', () => {
  it('đọc gói đang có từ entitlement trùng mã gói', () => {
    expect(ownedFromCustomerInfo(info('all', 'seller', 'khac') as never, bundledPurchaseConfig)).toEqual(['seller', 'all']);
    expect(ownedFromCustomerInfo(info() as never, bundledPurchaseConfig)).toEqual([]);
  });

  it('entitlement chưa nối: vẫn nhận gói từ sản phẩm đã mua; sản phẩm nâng cấp cho Trọn bộ', () => {
    expect(ownedFromCustomerInfo(bought(ids.seller) as never, bundledPurchaseConfig)).toEqual(['seller']);
    expect(ownedFromCustomerInfo(bought(ids.all, 'khac') as never, bundledPurchaseConfig)).toEqual(['all']);
    expect(ownedFromCustomerInfo(bought(ids.seller, upgradeId) as never, bundledPurchaseConfig)).toEqual(['seller', 'all']);
  });

  it('AC 7: giá là chuỗi store trả về, kể cả giá khuyến mãi; cấu hình SDK một lần', async () => {
    const rc = client();
    expect(await rc.prices()).toEqual({ seller: '39.000 ₫', all: '99.000 ₫' });
    await rc.prices();
    expect(mocked.configure).toHaveBeenCalledTimes(1);
    expect(mocked.configure).toHaveBeenCalledWith({ apiKey: 'test_key' });
    expect(mocked.getProducts).toHaveBeenCalledTimes(1);
    expect(mocked.getProducts.mock.calls[0]?.[1]).toBe('NON_SUBSCRIPTION');
  });

  it('không lấy được giá thì trả rỗng, lần sau hỏi lại', async () => {
    mocked.getProducts.mockRejectedValueOnce(new Error('offline'));
    const rc = client();
    expect(await rc.prices()).toEqual({});
    expect(await rc.prices()).toEqual({ seller: '39.000 ₫', all: '99.000 ₫' });
  });

  it('mua xong trả gói đang có', async () => {
    mocked.purchaseStoreProduct.mockResolvedValue({ customerInfo: info('seller') } as never);
    expect(await client().purchase('seller')).toEqual({ kind: 'purchased', owned: ['seller'] });
    expect(mocked.purchaseStoreProduct).toHaveBeenCalledWith(product(ids.seller, '39.000 ₫'));
  });

  it('mua nâng cấp thì mở Trọn bộ dù entitlement chưa về', async () => {
    mocked.getProducts.mockResolvedValue([product(upgradeId, '50.000 ₫')] as never);
    mocked.purchaseStoreProduct.mockResolvedValue({ customerInfo: info('seller') } as never);
    expect(await client().purchase('upgrade')).toEqual({ kind: 'purchased', owned: ['seller', 'all'] });
  });

  it.each([
    [{ code: '1', userCancelled: true }, 'cancelled'],
    [{ code: '20' }, 'pending'],
    [{ code: '10' }, 'failed'],
    [new Error('boom'), 'failed'],
  ])('lỗi mua %p thành %s', async (error, kind) => {
    mocked.purchaseStoreProduct.mockRejectedValue(error);
    expect(await client().purchase('all')).toEqual({ kind });
  });

  it('store không có sản phẩm thì mua lỗi, không gọi thanh toán', async () => {
    mocked.getProducts.mockResolvedValue([] as never);
    expect(await client().purchase('seller')).toEqual({ kind: 'failed' });
    expect(mocked.purchaseStoreProduct).not.toHaveBeenCalled();
  });

  it('AC 4: khôi phục trả gói của tài khoản store', async () => {
    mocked.restorePurchases.mockResolvedValue(info('all') as never);
    expect(await client().restore()).toEqual({ kind: 'restored', owned: ['all'] });
    mocked.restorePurchases.mockRejectedValue(new Error('offline'));
    expect(await client().restore()).toEqual({ kind: 'failed' });
  });

  it('AC 4: khôi phục nhận gói từ sản phẩm đã mua khi entitlement trống', async () => {
    mocked.restorePurchases.mockResolvedValue(bought(ids.seller) as never);
    expect(await client().restore()).toEqual({ kind: 'restored', owned: ['seller'] });
  });

  it('AC 5: hỏi store không được thì trả null để giữ bộ đệm', async () => {
    mocked.getCustomerInfo.mockResolvedValueOnce(info('seller') as never).mockRejectedValueOnce(new Error('offline'));
    const rc = client();
    expect(await rc.owned()).toEqual(['seller']);
    expect(await rc.owned()).toBeNull();
  });
});
