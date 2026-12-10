// Cấu hình gói và giới hạn bản miễn phí (US-11), đóng gói sẵn trong app. Lớp quyền (src/core/entitlements.ts)
// đọc giá trị từ đây; màn hình không viết cứng giới hạn hay mã sản phẩm.
// Mã sản phẩm là giá trị giữ chỗ (`placeholder: true`), chưa phải mã thật trên App Store, Google Play hay
// RevenueCat. Không phát hành khi còn placeholder.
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
};
