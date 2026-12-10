import { captureSize } from '@/core/image-export';

// Ảnh luôn ra 1080 × 1350 điểm ảnh (US-09, AC 2): Android nhận điểm ảnh, iOS nhận point nhân tỷ lệ màn hình.
it('kích thước chụp cho ra ảnh 1080 × 1350 trên cả hai nền tảng', () => {
  expect(captureSize('android', 2.625)).toEqual({ width: 1080, height: 1350 });
  const ios = captureSize('ios', 3);
  expect([ios.width * 3, ios.height * 3]).toEqual([1080, 1350]);
});
