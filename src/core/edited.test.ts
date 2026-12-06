import { formatEdited } from '@/core/edited';

const at = (day: number, hour: number) => new Date(2026, 7, day, hour).getTime();

describe('formatEdited', () => {
  it('theo ngày lịch, không theo số giờ', () => {
    const now = at(10, 9);
    expect(formatEdited(at(10, 1), now)).toBe('sửa hôm nay');
    expect(formatEdited(at(9, 23), now)).toBe('sửa hôm qua');
    expect(formatEdited(at(7, 10), now)).toBe('sửa 3 ngày trước');
    expect(formatEdited(at(3, 10), now)).toBe('sửa 03/08/2026');
    // Giờ máy lùi lại sau khi lưu: vẫn là hôm nay.
    expect(formatEdited(at(11, 1), now)).toBe('sửa hôm nay');
  });
});
