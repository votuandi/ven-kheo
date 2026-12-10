// Cửa hàng thật qua RevenueCat (US-11). Chỉ tệp này gọi SDK; màn hình đi qua PurchaseClient.
// Không gửi gì của người dùng ngoài giao dịch: không đặt thuộc tính khách hàng, không tên sản phẩm hay số tiền
// người dùng nhập (playbook purchases, mục 10).
import Purchases, { type CustomerInfo, type PurchasesError, type PurchasesStoreProduct } from 'react-native-purchases';

import { packIds, packForOption, type PackId, type PurchaseConfig, type PurchaseOption } from '@/core/entitlements';
import type { PurchaseClient, PurchaseOutcome, StorePrices } from '@/core/purchases';

/** Mã sản phẩm store của từng lựa chọn mua. */
export function productIdsFor(config: PurchaseConfig): Partial<Record<PurchaseOption, string>> {
  return {
    seller: config.packs.seller.productId,
    all: config.packs.all.productId,
    ...(config.upgrade ? { upgrade: config.upgrade.productId } : {}),
  };
}

/**
 * Gói đang có theo RevenueCat: entitlement đang hiệu lực (đặt trùng mã gói, src/core/purchase-config.ts), hoặc
 * sản phẩm của gói nằm trong các giao dịch đã mua, phòng khi entitlement chưa nối đúng trên RevenueCat.
 * Sản phẩm nâng cấp cho gói Trọn bộ.
 */
export function ownedFromCustomerInfo(
  info: Pick<CustomerInfo, 'entitlements' | 'allPurchasedProductIdentifiers'>,
  config: PurchaseConfig,
): readonly PackId[] {
  const active = info.entitlements.active;
  const bought = new Set(info.allPurchasedProductIdentifiers ?? []);
  const ids = productIdsFor(config);
  const purchased = (pack: PackId) => {
    const options: readonly PurchaseOption[] = pack === 'all' ? ['all', 'upgrade'] : [pack];
    return options.some((option) => {
      const id = ids[option];
      return id !== undefined && bought.has(id);
    });
  };
  return packIds.filter((pack) => active[pack] !== undefined || purchased(pack));
}

function errorCode(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null) return undefined;
  const code = (error as Partial<PurchasesError>).code;
  return typeof code === 'string' ? code : undefined;
}

export function createRevenueCatClient({ apiKey, config }: { apiKey: string; config: PurchaseConfig }): PurchaseClient {
  const ids = productIdsFor(config);
  let configured = false;
  const ensure = () => {
    if (!configured) {
      Purchases.configure({ apiKey });
      configured = true;
    }
  };
  let products: Promise<Map<string, PurchasesStoreProduct>> | null = null;
  const loadProducts = () => {
    ensure();
    products ??= Purchases.getProducts(Object.values(ids), Purchases.PRODUCT_CATEGORY.NON_SUBSCRIPTION)
      .then((list) => new Map(list.map((product) => [product.identifier, product])))
      .catch((error: unknown) => {
        products = null;
        throw error;
      });
    return products;
  };
  const productFor = async (option: PurchaseOption) => {
    const id = ids[option];
    return id ? (await loadProducts()).get(id) : undefined;
  };

  return {
    async prices() {
      const prices: StorePrices = {};
      try {
        for (const option of Object.keys(ids) as PurchaseOption[]) {
          const product = await productFor(option);
          if (product) prices[option] = product.priceString;
        }
      } catch {
        // Không có giá thì màn Mua gói vẫn mua được; store hiện giá trên bảng thanh toán.
      }
      return prices;
    },
    async purchase(option): Promise<PurchaseOutcome> {
      try {
        const product = await productFor(option);
        if (!product) return { kind: 'failed' };
        const { customerInfo } = await Purchases.purchaseStoreProduct(product);
        const owned = ownedFromCustomerInfo(customerInfo, config);
        // Store xác nhận giao dịch nhưng entitlement chưa nối đúng: vẫn mở gói vừa mua.
        const pack = packForOption(option);
        return { kind: 'purchased', owned: owned.includes(pack) ? owned : [...owned, pack] };
      } catch (error) {
        const code = errorCode(error);
        if (code === Purchases.PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) return { kind: 'cancelled' };
        if (code === Purchases.PURCHASES_ERROR_CODE.PAYMENT_PENDING_ERROR) return { kind: 'pending' };
        return { kind: 'failed' };
      }
    },
    async restore() {
      try {
        ensure();
        return { kind: 'restored', owned: ownedFromCustomerInfo(await Purchases.restorePurchases(), config) };
      } catch {
        return { kind: 'failed' };
      }
    },
    async owned() {
      try {
        ensure();
        return ownedFromCustomerInfo(await Purchases.getCustomerInfo(), config);
      } catch {
        return null;
      }
    },
  };
}
