// Cấu hình gói và giới hạn bản miễn phí (US-11), đóng gói sẵn trong app. Lớp quyền (src/core/entitlements.ts)
// đọc giá trị từ đây; màn hình không viết cứng giới hạn hay mã sản phẩm.
// Mã sản phẩm là giá trị giữ chỗ (`placeholder: true`), chưa phải mã thật trên App Store, Google Play hay
// RevenueCat. Không phát hành khi còn placeholder.
// Entitlement trên RevenueCat đặt trùng mã gói: `seller` và `all`. Gói Trọn bộ phải mở cả hai.
// `upgrade`: sản phẩm nâng gói Người bán lên Trọn bộ (AC 10). Cách tính giá nâng cấp là câu hỏi mở, cần chủ dự án
// quyết trước phát hành; bản hiện tại bán một sản phẩm riêng, giá lấy từ store như hai gói kia.
export const purchaseConfigData: unknown = {
  version: 1,
  placeholder: true,
  freeRecordLimit: 3,
  packs: {
    seller: {
      productId: 'PLACEHOLDER_venkheo_seller',
      modules: ['lai-san', 'khuyen-mai', 'quang-cao', 'gia-handmade'],
    },
    all: {
      productId: 'PLACEHOLDER_venkheo_all',
      modules: 'all',
    },
  },
  upgrade: {
    productId: 'PLACEHOLDER_venkheo_upgrade_all',
    pricing: 'placeholder',
  },
};
