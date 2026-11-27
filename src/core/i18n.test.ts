import { defaultLocale, resolveLocale, t, translate } from '@/core/i18n';
import vi from '@/locales/vi.json';

describe('resolveLocale', () => {
  it.each([
    [['vi'], 'vi'],
    [['vi-VN'], 'vi'],
    [['en', 'vi'], 'vi'],
    [['en-US', 'fr'], 'vi'],
    [[null, undefined], 'vi'],
    [[], 'vi'],
  ] as const)('%p → %p', (codes, expected) => {
    expect(resolveLocale(codes)).toBe(expected);
  });
});

describe('t', () => {
  it('đọc chuỗi từ tệp tiếng Việt', () => {
    expect(defaultLocale).toBe('vi');
    expect(t('app.name')).toBe('Vén Khéo');
  });

  it('thay tham số, giữ nguyên chỗ thiếu tham số', () => {
    const catalog = { ...vi, app: { name: 'Chào {ten}, còn {so} việc, {thieu}' } };
    expect(translate(catalog, 'app.name', { ten: 'Lan', so: 3 })).toBe('Chào Lan, còn 3 việc, {thieu}');
  });

  it('thiếu khóa trong bảng thì lấy tiếng Việt', () => {
    const empty = {} as typeof vi;
    expect(translate(empty, 'app.name')).toBe('Vén Khéo');
  });
});

describe('tệp ngôn ngữ', () => {
  it('mọi chuỗi lá đều không rỗng', () => {
    const leaves: string[] = [];
    const walk = (node: unknown) => {
      if (typeof node === 'string') leaves.push(node);
      else if (node && typeof node === 'object') Object.values(node).forEach(walk);
    };
    walk(vi);
    expect(leaves.length).toBeGreaterThan(0);
    for (const leaf of leaves) expect(leaf.trim()).not.toBe('');
  });
});
