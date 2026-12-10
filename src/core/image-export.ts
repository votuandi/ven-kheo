// Xuất ảnh kết quả (US-09): chụp khung ảnh trên máy, mở bảng chia sẻ của hệ điều hành, lưu vào thư viện ảnh.
// Màn hình chỉ gọi lớp này; test truyền bản giả qua ServicesProvider.
import * as MediaLibrary from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import type { ComponentRef, RefObject } from 'react';
import { Linking, PixelRatio, Platform, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { SHARE_IMAGE } from '@/core/share';

export type SaveOutcome = 'saved' | 'denied';

export interface ImageExport {
  /** Chụp khung ảnh thành tệp PNG 1080 × 1350, trả đường dẫn tệp tạm. */
  capture(view: RefObject<ComponentRef<typeof View> | null>): Promise<string>;
  /** Mở bảng chia sẻ của hệ điều hành với tệp ảnh. */
  share(uri: string): Promise<void>;
  /** Xin quyền thư viện ảnh khi cần rồi lưu; bị từ chối thì trả `denied`, không ném lỗi (AC 6). */
  save(uri: string): Promise<SaveOutcome>;
  /** Mở trang cài đặt của app để người dùng tự bật quyền. */
  openSettings(): Promise<void>;
}

/** Chiều rộng, cao truyền cho captureRef: Android tính bằng điểm ảnh, iOS tính bằng point nhân với tỷ lệ màn hình. */
export function captureSize(os: string, pixelRatio: number): { width: number; height: number } {
  if (os === 'ios') return { width: SHARE_IMAGE.width / pixelRatio, height: SHARE_IMAGE.height / pixelRatio };
  return { ...SHARE_IMAGE };
}

export const nativeImageExport: ImageExport = {
  capture: (view) => captureRef(view, { format: 'png', result: 'tmpfile', ...captureSize(Platform.OS, PixelRatio.get()) }),
  share: (uri) => Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png' }),
  async save(uri) {
    // Chỉ xin quyền ghi: không đọc thư viện của người dùng. Android 10 trở lên không cần hỏi.
    let permission = await MediaLibrary.getPermissionsAsync(true);
    if (!permission.granted && permission.canAskAgain) permission = await MediaLibrary.requestPermissionsAsync(true);
    if (!permission.granted) return 'denied';
    await MediaLibrary.Asset.create(uri);
    return 'saved';
  },
  openSettings: () => Linking.openSettings(),
};
