import { moduleRegistry } from '@/modules';

describe('sổ module', () => {
  it('4 module bản 1.0 của nghề bán hàng đứng đầu, đúng thứ tự mockup; rồi Giá vốn món (US-13) và Nhập hàng (US-14)', () => {
    const available = moduleRegistry.all.filter((m) => m.status === 'available');
    expect(available.map((m) => m.id)).toEqual(['lai-san', 'khuyen-mai', 'quang-cao', 'gia-handmade', 'gia-von-mon', 'nhap-hang']);
    expect(available.slice(0, 4).every((m) => m.trades.includes('ban-hang'))).toBe(true);
    expect(moduleRegistry.get('gia-von-mon')?.trades).toEqual(['quan-an']);
    // Người order hàng từ Trung Quốc về bán (US-14).
    expect(moduleRegistry.get('nhap-hang')?.trades).toEqual(['ban-hang']);
  });

  it('mọi module của bản 1.1 đã có màn tính', () => {
    expect(moduleRegistry.all.filter((m) => m.status === 'coming-soon')).toEqual([]);
  });
});
