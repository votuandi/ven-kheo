// Tệp dữ liệu (US-12): ghi tệp sao lưu hay CSV rồi mở bảng chia sẻ của hệ điều hành (lưu vào Tệp, iCloud Drive,
// Google Drive), và chọn tệp sao lưu để khôi phục. Màn hình chỉ gọi lớp này; test truyền bản giả.
import { getDocumentAsync } from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

export type DataFileKind = 'backup' | 'csv';

export interface DataFiles {
  /** Ghi `content` vào tệp tạm tên `name` rồi mở bảng chia sẻ. */
  share(name: string, content: string, kind: DataFileKind): Promise<void>;
  /** Mở bộ chọn tệp; trả nội dung tệp, hoặc `null` khi người dùng hủy. */
  pick(): Promise<string | null>;
}

const MIME: Record<DataFileKind, { mimeType: string; UTI: string }> = {
  backup: { mimeType: 'application/json', UTI: 'public.json' },
  csv: { mimeType: 'text/csv', UTI: 'public.comma-separated-values-text' },
};

export const nativeDataFiles: DataFiles = {
  async share(name, content, kind) {
    const file = new File(Paths.cache, name);
    if (file.exists) file.delete();
    file.create();
    await file.write(content);
    await Sharing.shareAsync(file.uri, { ...MIME[kind], dialogTitle: name });
  },
  async pick() {
    // Tệp lưu trên Google Drive thường không mang kiểu JSON: cho chọn mọi tệp, nội dung được kiểm khi đọc.
    const result = await getDocumentAsync({ type: '*/*', copyToCacheDirectory: true, multiple: false });
    const asset = result.canceled ? undefined : result.assets[0];
    if (!asset) return null;
    return new File(asset.uri).text();
  },
};
