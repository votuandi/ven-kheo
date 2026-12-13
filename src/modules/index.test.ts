import { moduleRegistry } from '@/modules';

describe('sổ module', () => {
  it('20 module được xếp theo mức độ phổ biến và độ phủ tệp người dùng từ cao xuống thấp', () => {
    const available = moduleRegistry.all.filter((m) => m.status === 'available');
    expect(available.map((m) => m.id)).toEqual([
      'chi-tieu',
      'heo-dat',
      'so-no',
      'so-gia',
      'luong-gross-net',
      'lai-vay',
      'chia-tien-tro',
      'lai-san',
      'khuyen-mai',
      'quang-cao',
      'nhap-hang',
      'mung-cuoi',
      'luong-ca',
      'tai-xe',
      'gia-von-mon',
      'gia-handmade',
      'bao-gia',
      'chu-tro',
      'gia-cong',
      'du-toan',
    ]);
    expect(moduleRegistry.get('gia-von-mon')?.trades).toEqual(['quan-an']);
    // Người order hàng từ Trung Quốc về bán (US-14).
    expect(moduleRegistry.get('nhap-hang')?.trades).toEqual(['ban-hang']);
    // Thợ điện lạnh, thợ sơn sửa lập báo giá (US-16).
    expect(moduleRegistry.get('bao-gia')?.trades).toEqual(['tho']);
    // Chủ trọ nằm trong nghề thợ, dịch vụ tự do (US-17).
    expect(moduleRegistry.get('chu-tro')?.trades).toEqual(['tho']);
    // Người làm dịch vụ tự do (US-18).
    expect(moduleRegistry.get('gia-cong')?.trades).toEqual(['tho']);
    // Thợ xây, thầu nhỏ (US-19).
    expect(moduleRegistry.get('du-toan')?.trades).toEqual(['tho']);
    // Công nhân, điều dưỡng làm ca (US-20).
    expect(moduleRegistry.get('luong-ca')?.trades).toEqual(['lam-ca']);
    // Tài xế xe công nghệ nằm trong nghề làm ca (US-22).
    expect(moduleRegistry.get('tai-xe')?.trades).toEqual(['lam-ca']);
    // Người ở ghép đi làm (US-23).
    expect(moduleRegistry.get('chia-tien-tro')?.trades).toEqual(['lam-ca']);
    // Người đi làm vay trả góp (US-24); chưa có nghề gia đình.
    expect(moduleRegistry.get('lai-vay')?.trades).toEqual(['lam-ca']);
    // Người vừa tổ chức đám cưới (US-27); chưa có nghề gia đình nên đặt cạnh Lãi vay thật.
    expect(moduleRegistry.get('mung-cuoi')?.trades).toEqual(['lam-ca']);
    // Người đi chợ (US-28); chưa có nghề gia đình.
    expect(moduleRegistry.get('so-gia')?.trades).toEqual(['lam-ca']);
  });

  it('mọi module của bản 1.1 đã có màn tính', () => {
    expect(moduleRegistry.all.filter((m) => m.status === 'coming-soon')).toEqual([]);
  });
});
