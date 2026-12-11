import { moduleRegistry } from '@/modules';

describe('sổ module', () => {
  it('4 module bản 1.0 của nghề bán hàng đứng đầu, đúng thứ tự mockup; rồi Giá vốn món (US-13), Nhập hàng (US-14), Báo giá (US-16), Chủ trọ (US-17), Giá công freelancer (US-18), Dự toán sửa nhà (US-19), Lương ca (US-20), Lương gross/net (US-21), Tài xế công nghệ (US-22), Chia tiền trọ (US-23), Lãi vay thật (US-24), Sổ nợ (US-26), Sổ mừng cưới (US-27), So giá đơn vị (US-28)', () => {
    const available = moduleRegistry.all.filter((m) => m.status === 'available');
    expect(available.map((m) => m.id)).toEqual(['lai-san', 'khuyen-mai', 'quang-cao', 'gia-handmade', 'gia-von-mon', 'nhap-hang', 'bao-gia', 'chu-tro', 'gia-cong', 'du-toan', 'luong-ca', 'luong-gross-net', 'tai-xe', 'chia-tien-tro', 'lai-vay', 'so-no', 'mung-cuoi', 'so-gia', 'heo-dat', 'chi-tieu']);
    expect(available.slice(0, 4).every((m) => m.trades.includes('ban-hang'))).toBe(true);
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
