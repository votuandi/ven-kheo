import { render, screen, userEvent, within } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { BusinessDocument } from '@/core/document';
import { createMemoryEntitlements, type Entitlements } from '@/core/entitlements';
import { createMemoryKeyValueStore } from '@/core/fee-config';
import { createPreferenceStore } from '@/core/preferences';
import { SELLER_PROFILE_KEY, type SellerProfile } from '@/core/seller-profile';
import { makeDocumentExport, makeServices } from '@/test/services';

import { DocumentScreen } from '.';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));

beforeEach(() => mockPush.mockClear());

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };

// Ví dụ mockup 15.
const doc: BusinessDocument = {
  kind: 'quote',
  number: '0012',
  issuedAt: new Date(2026, 10, 11).getTime(),
  customer: 'Chị Hoa',
  lines: [
    { name: 'Vệ sinh máy lạnh treo tường', quantity: 2, amount: 300000 },
    { name: 'Nạp gas R32', quantity: 1, amount: 350000 },
    { name: 'Thay tụ quạt', quantity: 1, amount: 180000 },
  ],
  adjustments: [{ label: 'Giảm giá', amount: -30000 }],
};

const profile: SellerProfile = {
  name: 'Điện lạnh Minh Tâm',
  phone: '0909 000 000',
  address: 'Quận 3',
  logo: 'data:image/jpeg;base64,AAAA',
  bank: { bin: '970436', accountNumber: '0011001234567', accountName: 'NGUYEN MINH TAM' },
};

async function setup({ seller = profile, entitlements }: { seller?: SellerProfile | null; entitlements?: Entitlements } = {}) {
  const preferences = createPreferenceStore(createMemoryKeyValueStore());
  if (seller) preferences.set(SELLER_PROFILE_KEY, seller);
  const documents = makeDocumentExport();
  const services = makeServices({ preferences, documents, ...(entitlements ? { entitlements } : {}) });
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <SafeAreaProvider initialMetrics={metrics}>
      <services.wrapper>{children}</services.wrapper>
    </SafeAreaProvider>
  );
  await render(<DocumentScreen doc={doc} />, { wrapper: Wrapper });
  return { ...services, documents };
}

const paper = () => within(screen.getByTestId('document-paper'));

describe('Xem trước chứng từ PDF (US-15)', () => {
  it('hiện người bán, bảng hạng mục, tổng tiền và mã VietQR theo mockup 15', async () => {
    await setup();
    expect(screen.getByText('Báo giá số 0012 · khổ A5')).toBeOnTheScreen();
    expect(paper().getByText('Điện lạnh Minh Tâm')).toBeOnTheScreen();
    expect(paper().getByText('BÁO GIÁ')).toBeOnTheScreen();
    expect(paper().getByText('Khách hàng: Chị Hoa')).toBeOnTheScreen();
    expect(paper().getByText('Vệ sinh máy lạnh treo tường')).toBeOnTheScreen();
    expect(paper().getByText('830.000')).toBeOnTheScreen();
    expect(paper().getByText('−30.000')).toBeOnTheScreen();
    expect(paper().getByTestId('document-total')).toHaveTextContent('800.000 đ');
    expect(paper().getByLabelText('Mã VietQR chuyển khoản 800.000 đ')).toBeOnTheScreen();
    expect(paper().getByText('Vietcombank · 0011001234567')).toBeOnTheScreen();
    expect(paper().getByText('Nội dung: BG0012 Chi Hoa')).toBeOnTheScreen();
    expect(screen.queryByTestId('document-profile-prompt')).not.toBeOnTheScreen();
  });

  it('bản miễn phí có dòng "Tạo bằng Vén Khéo", không in logo; chạm gợi ý thì mở màn Mua gói', async () => {
    await setup();
    expect(paper().getByTestId('document-footer')).toHaveTextContent('Tạo bằng Vén Khéo');
    expect(paper().queryByTestId('document-logo')).not.toBeOnTheScreen();
    await userEvent.press(screen.getByTestId('document-branding-locked'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/purchase', params: { source: 'document-branding' } });
  });

  it('gói có Thợ và dịch vụ bỏ dòng chân trang và in logo riêng', async () => {
    await setup({ entitlements: createMemoryEntitlements(['all']) });
    expect(paper().queryByTestId('document-footer')).not.toBeOnTheScreen();
    expect(paper().getByTestId('document-logo')).toBeOnTheScreen();
    expect(screen.queryByTestId('document-branding-locked')).not.toBeOnTheScreen();
  });

  it('AC 3: chưa có tài khoản ngân hàng thì vẫn xuất được PDF, không có mã QR', async () => {
    const { documents } = await setup({ seller: { ...profile, bank: null } });
    expect(paper().queryByTestId('document-qr')).not.toBeOnTheScreen();
    expect(screen.getByText('Chưa có tài khoản ngân hàng nên phiếu chưa có mã VietQR.')).toBeOnTheScreen();
    await userEvent.press(screen.getByTestId('document-share'));
    expect(documents.toPdf).toHaveBeenCalledTimes(1);
    const [html, name] = documents.toPdf.mock.calls[0] ?? [];
    expect(name).toBe('bao-gia-0012.pdf');
    expect(html).not.toContain('<svg');
    expect(html).toContain('800.000 đ');
    expect(documents.share).toHaveBeenCalledWith('file:///tmp/bao-gia-0012.pdf');
  });

  it('lần xuất đầu chưa có hồ sơ thì mời nhập hồ sơ', async () => {
    await setup({ seller: null });
    expect(paper().getByText('Tên cửa hàng của bạn')).toBeOnTheScreen();
    await userEvent.press(screen.getByTestId('document-open-profile'));
    expect(mockPush).toHaveBeenCalledWith('/seller-profile');
  });

  it('AC 4 và AC 5: PDF có mã QR đúng tổng tiền; sự kiện đo lường không mang số tiền hay tài khoản', async () => {
    const { documents, analytics } = await setup();
    await userEvent.press(screen.getByTestId('document-share'));
    const [html] = documents.toPdf.mock.calls[0] ?? [];
    expect(html).toContain('<svg');
    expect(html).toContain('800.000 đ');
    expect(analytics.entries()).toEqual([{ event: 'document_exported', props: { kind: 'quote', action: 'share' } }]);
    expect(JSON.stringify(analytics.entries())).not.toContain('0011001234567');
  });

  it('lưu tệp thì báo đã lưu', async () => {
    const { documents } = await setup();
    await userEvent.press(screen.getByTestId('document-save'));
    expect(documents.save).toHaveBeenCalledWith('file:///tmp/bao-gia-0012.pdf', 'bao-gia-0012.pdf');
    expect(screen.getByTestId('document-status-saved')).toHaveTextContent('Đã lưu tệp PDF.');
  });

  it('lưu bị bỏ ngang thì không báo gì', async () => {
    const { documents } = await setup();
    documents.save.mockResolvedValueOnce('cancelled');
    await userEvent.press(screen.getByTestId('document-save'));
    expect(screen.queryByTestId('document-status-saved')).not.toBeOnTheScreen();
  });

  it('in lỗi thì báo thử lại', async () => {
    const { documents } = await setup();
    documents.toPdf.mockRejectedValueOnce(new Error('print'));
    await userEvent.press(screen.getByTestId('document-share'));
    expect(screen.getByTestId('document-status-failed')).toHaveTextContent('Chưa xuất được PDF. Bạn thử lại nhé.');
  });
});
