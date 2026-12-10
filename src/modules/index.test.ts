import { moduleRegistry } from '@/modules';

describe('sổ module', () => {
  it('4 module bản 1.0 của nghề bán hàng đứng đầu, đúng thứ tự mockup; rồi Giá vốn món của quán ăn (US-13)', () => {
    const available = moduleRegistry.all.filter((m) => m.status === 'available');
    expect(available.map((m) => m.id)).toEqual(['lai-san', 'khuyen-mai', 'quang-cao', 'gia-handmade', 'gia-von-mon']);
    expect(available.slice(0, 4).every((m) => m.trades.includes('ban-hang'))).toBe(true);
    expect(moduleRegistry.get('gia-von-mon')?.trades).toEqual(['quan-an']);
  });

  it('module sắp có không có màn tính', () => {
    const comingSoon = moduleRegistry.all.filter((m) => m.status === 'coming-soon');
    expect(comingSoon.map((m) => m.id)).toEqual(['nhap-hang']);
    expect(comingSoon.every((m) => !('Screen' in m))).toBe(true);
  });
});
