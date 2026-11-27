import { moduleRegistry } from '@/modules';

describe('sổ module bản 1.0', () => {
  it('có 4 module đang có của nghề bán hàng, đúng thứ tự mockup', () => {
    const available = moduleRegistry.all.filter((m) => m.status === 'available');
    expect(available.map((m) => m.id)).toEqual(['lai-san', 'khuyen-mai', 'quang-cao', 'gia-handmade']);
    expect(available.every((m) => m.trades.includes('ban-hang'))).toBe(true);
  });

  it('module sắp có không có màn tính', () => {
    const comingSoon = moduleRegistry.all.filter((m) => m.status === 'coming-soon');
    expect(comingSoon.map((m) => m.id)).toEqual(['gia-von-mon', 'nhap-hang']);
    expect(comingSoon.every((m) => !('Screen' in m))).toBe(true);
  });
});
