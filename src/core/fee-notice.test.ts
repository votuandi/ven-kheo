import { formatDate, isFeeNoticeActive } from '@/core/fee-notice';

const DAY = 24 * 60 * 60 * 1000;
const changedAt = new Date(2026, 7, 3, 9, 0).getTime();
const notice = { platform: 'TikTok Shop', changedAt };

describe('isFeeNoticeActive', () => {
  it('hiện trong 7 ngày sau khi bảng phí đổi', () => {
    expect(isFeeNoticeActive(notice, changedAt)).toBe(true);
    expect(isFeeNoticeActive(notice, changedAt + 7 * DAY - 1)).toBe(true);
  });

  it('ẩn từ ngày thứ 7 trở đi, khi chưa tới ngày đổi, hoặc khi không có thông báo', () => {
    expect(isFeeNoticeActive(notice, changedAt + 7 * DAY)).toBe(false);
    expect(isFeeNoticeActive(notice, changedAt - 1)).toBe(false);
    expect(isFeeNoticeActive(null, changedAt)).toBe(false);
  });
});

describe('formatDate', () => {
  it('viết ngày dạng 03/08/2026', () => {
    expect(formatDate(changedAt)).toBe('03/08/2026');
  });
});
