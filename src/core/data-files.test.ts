import { getDocumentAsync } from 'expo-document-picker';
import * as Sharing from 'expo-sharing';

import { nativeDataFiles } from '@/core/data-files';

const mockFiles = new Map<string, string>();

jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn(async () => {}) }));
jest.mock('expo-file-system', () => {
  class MockFile {
    uri: string;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = parts.map((p) => (typeof p === 'string' ? p : p.uri)).join('/');
    }
    get exists() {
      return mockFiles.has(this.uri);
    }
    delete() {
      mockFiles.delete(this.uri);
    }
    create() {
      mockFiles.set(this.uri, '');
    }
    async write(content: string) {
      mockFiles.set(this.uri, content);
    }
    async text() {
      return mockFiles.get(this.uri) ?? '';
    }
  }
  return { File: MockFile, Paths: { cache: { uri: 'file:///cache' } } };
});

const picker = getDocumentAsync as jest.MockedFunction<typeof getDocumentAsync>;

beforeEach(() => mockFiles.clear());

describe('tệp dữ liệu trên máy', () => {
  it('ghi đè tệp tạm cùng tên rồi mở bảng chia sẻ với kiểu tệp đúng', async () => {
    mockFiles.set('file:///cache/a.csv', 'cũ');
    await nativeDataFiles.share('a.csv', '﻿Tên', 'csv');
    expect(mockFiles.get('file:///cache/a.csv')).toBe('﻿Tên');
    expect(Sharing.shareAsync).toHaveBeenCalledWith('file:///cache/a.csv', expect.objectContaining({ mimeType: 'text/csv' }));
  });

  it('hủy chọn tệp thì trả null', async () => {
    picker.mockResolvedValueOnce({ canceled: true, assets: null });
    expect(await nativeDataFiles.pick()).toBeNull();
  });

  it('chọn tệp thì trả nội dung', async () => {
    mockFiles.set('file:///picked.json', '{"a":1}');
    picker.mockResolvedValueOnce({ canceled: false, assets: [{ uri: 'file:///picked.json', name: 'picked.json', lastModified: 0 }] });
    expect(await nativeDataFiles.pick()).toBe('{"a":1}');
  });
});
