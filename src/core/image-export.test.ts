import * as MediaLibrary from 'expo-media-library';

import { captureSize, nativeImageExport } from '@/core/image-export';

jest.mock('expo-media-library', () => ({
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  Asset: { create: jest.fn(async () => ({})) },
}));

const media = jest.mocked(MediaLibrary);
const permission = (granted: boolean, canAskAgain: boolean) => ({ granted, canAskAgain }) as Awaited<ReturnType<typeof MediaLibrary.getPermissionsAsync>>;

beforeEach(() => jest.clearAllMocks());

// Ảnh luôn ra 1080 × 1350 điểm ảnh (US-09, AC 2): Android nhận điểm ảnh, iOS nhận point nhân tỷ lệ màn hình.
it('kích thước chụp cho ra ảnh 1080 × 1350 trên cả hai nền tảng', () => {
  expect(captureSize('android', 2.625)).toEqual({ width: 1080, height: 1350 });
  const ios = captureSize('ios', 3);
  expect([ios.width * 3, ios.height * 3]).toEqual([1080, 1350]);
});

describe('Lưu ảnh vào thư viện (US-09, AC 6)', () => {
  it('lần đầu chưa có quyền thì xin quyền ghi; được cho phép thì lưu', async () => {
    media.getPermissionsAsync.mockResolvedValueOnce(permission(false, true));
    media.requestPermissionsAsync.mockResolvedValueOnce(permission(true, true));
    await expect(nativeImageExport.save('file:///tmp/a.png')).resolves.toBe('saved');
    expect(media.getPermissionsAsync).toHaveBeenCalledWith(true);
    expect(media.requestPermissionsAsync).toHaveBeenCalledWith(true);
    expect(media.Asset.create).toHaveBeenCalledWith('file:///tmp/a.png');
  });

  it('bị từ chối thì trả denied, không lưu, không ném lỗi', async () => {
    media.getPermissionsAsync.mockResolvedValueOnce(permission(false, true));
    media.requestPermissionsAsync.mockResolvedValueOnce(permission(false, false));
    await expect(nativeImageExport.save('file:///tmp/a.png')).resolves.toBe('denied');
    expect(media.Asset.create).not.toHaveBeenCalled();
  });

  it('đã từ chối hẳn (không hỏi lại được) thì trả denied ngay, không hỏi lại', async () => {
    media.getPermissionsAsync.mockResolvedValueOnce(permission(false, false));
    await expect(nativeImageExport.save('file:///tmp/a.png')).resolves.toBe('denied');
    expect(media.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(media.Asset.create).not.toHaveBeenCalled();
  });

  it('đã có quyền thì lưu luôn, không hỏi', async () => {
    media.getPermissionsAsync.mockResolvedValueOnce(permission(true, true));
    await expect(nativeImageExport.save('file:///tmp/a.png')).resolves.toBe('saved');
    expect(media.requestPermissionsAsync).not.toHaveBeenCalled();
  });
});
