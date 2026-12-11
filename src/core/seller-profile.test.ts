import { emptySellerProfile, normalizeAccountName, parseSellerProfile, serializeSellerProfile, type SellerProfile } from '@/core/seller-profile';

const profile: SellerProfile = {
  name: 'Điện lạnh Minh Tâm',
  phone: '0909 000 000',
  address: 'Quận 3',
  logo: 'data:image/jpeg;base64,AAAA',
  bank: { bin: '970436', accountNumber: '0011001234567', accountName: 'NGUYEN MINH TAM' },
};

describe('hồ sơ người bán', () => {
  it('lưu rồi đọc lại đúng', () => {
    expect(parseSellerProfile(serializeSellerProfile(profile))).toEqual(profile);
    expect(parseSellerProfile(serializeSellerProfile(emptySellerProfile))).toEqual(emptySellerProfile);
  });

  it('chưa có hoặc hỏng thì null', () => {
    expect(parseSellerProfile(undefined)).toBeNull();
    expect(parseSellerProfile('x')).toBeNull();
    expect(parseSellerProfile([])).toBeNull();
  });

  it('bỏ tài khoản sai dạng hay ngân hàng lạ, bỏ logo không phải ảnh', () => {
    const parsed = parseSellerProfile({ ...profile, logo: 'https://x', bank: { ...profile.bank, bin: '000000' } });
    expect(parsed?.bank).toBeNull();
    expect(parsed?.logo).toBeNull();
    expect(parseSellerProfile({ ...profile, bank: { ...profile.bank, accountNumber: '12' } })?.bank).toBeNull();
    expect(parseSellerProfile({ ...profile, bank: { ...profile.bank, accountName: ' ' } })?.bank).toBeNull();
  });

  it('tên chủ tài khoản in hoa không dấu', () => {
    expect(normalizeAccountName('Nguyễn Minh Tâm')).toBe('NGUYEN MINH TAM');
    expect(normalizeAccountName('đặng  đức')).toBe('DANG DUC');
  });
});
