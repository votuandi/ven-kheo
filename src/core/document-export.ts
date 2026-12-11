// Xuất chứng từ PDF (US-15): in HTML thành tệp PDF khổ A5 ngay trên máy (expo-print, không cần mạng), mở bảng
// chia sẻ của hệ điều hành (Zalo, tin nhắn, email) hoặc lưu vào thư mục người dùng chọn; chọn ảnh logo.
// Màn hình chỉ gọi lớp này; test truyền bản giả qua ServicesProvider.
import { Directory, File, Paths } from 'expo-file-system';
import { launchImageLibraryAsync } from 'expo-image-picker';
import { printToFileAsync } from 'expo-print';
import * as Sharing from 'expo-sharing';

import { A5 } from '@/core/document';

export type FileSaveOutcome = 'saved' | 'cancelled';

export interface DocumentExport {
  /** In HTML thành tệp PDF khổ A5 tên `name` trong bộ nhớ đệm, trả đường dẫn tệp. */
  toPdf(html: string, name: string): Promise<string>;
  /** Mở bảng chia sẻ của hệ điều hành với tệp PDF. */
  share(uri: string): Promise<void>;
  /** Cho người dùng chọn thư mục rồi chép tệp vào đó; bỏ ngang thì trả `cancelled`. */
  save(uri: string, name: string): Promise<FileSaveOutcome>;
  /** Chọn một ảnh vuông làm logo; trả data URI JPEG, hoặc `null` khi bỏ ngang. */
  pickLogo(): Promise<string | null>;
}

const PDF = { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' };

export const nativeDocumentExport: DocumentExport = {
  async toPdf(html, name) {
    const { uri } = await printToFileAsync({ html, width: A5.width, height: A5.height });
    const target = new File(Paths.cache, name);
    if (target.exists) target.delete();
    await new File(uri).move(target);
    return target.uri;
  },
  share: (uri) => Sharing.shareAsync(uri, { ...PDF, dialogTitle: new File(uri).name }),
  async save(uri, name) {
    let directory: Directory;
    try {
      directory = await Directory.pickDirectoryAsync();
    } catch {
      return 'cancelled';
    }
    const output = directory.createFile(name, PDF.mimeType);
    await output.write(await new File(uri).bytes());
    return 'saved';
  },
  async pickLogo() {
    // Bộ chọn ảnh của hệ thống: không cần quyền đọc cả thư viện ảnh. Ảnh nhỏ, nén vừa đủ để nhúng vào PDF.
    const result = await launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.4, base64: true });
    const asset = result.canceled ? undefined : result.assets[0];
    if (!asset?.base64) return null;
    return `data:image/jpeg;base64,${asset.base64}`;
  },
};
