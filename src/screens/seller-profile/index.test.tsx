import { render, screen, userEvent } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { fromDocumentParams } from '@/core/document';
import { createMemoryEntitlements, type Entitlements } from '@/core/entitlements';
import { createMemoryKeyValueStore } from '@/core/fee-config';
import { createPreferenceStore } from '@/core/preferences';
import { parseSellerProfile, SELLER_PROFILE_KEY } from '@/core/seller-profile';
import { makeDocumentExport, makeServices } from '@/test/services';

import { SellerProfileScreen } from '.';

const mockPush = jest.fn();
const mockBack = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush, back: mockBack, canGoBack: () => true }) }));

beforeEach(() => {
  mockPush.mockClear();
  mockBack.mockClear();
});

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };

async function setup({ entitlements, logo = null }: { entitlements?: Entitlements; logo?: string | null } = {}) {
  const preferences = createPreferenceStore(createMemoryKeyValueStore());
  const documents = makeDocumentExport(logo);
  const services = makeServices({ preferences, documents, ...(entitlements ? { entitlements } : {}) });
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <SafeAreaProvider initialMetrics={metrics}>
      <services.wrapper>{children}</services.wrapper>
    </SafeAreaProvider>
  );
  await render(<SellerProfileScreen />, { wrapper: Wrapper });
  return { ...services, preferences, documents };
}

const saved = (preferences: ReturnType<typeof createPreferenceStore>) => parseSellerProfile(preferences.get(SELLER_PROFILE_KEY));

describe('Hồ sơ người bán (US-15)', () => {
  it('nhập hồ sơ và tài khoản một lần, lưu trên máy', async () => {
    const user = userEvent.setup();
    const { preferences, services } = await setup();
    await user.type(screen.getByTestId('seller-name'), 'Điện lạnh Minh Tâm');
    await user.type(screen.getByTestId('seller-phone'), '0909000000');
    await user.press(screen.getByTestId('seller-bank'));
    await user.press(screen.getByTestId('seller-bank-970436'));
    expect(screen.queryByTestId('seller-bank-list')).not.toBeOnTheScreen();
    expect(screen.getByText('Vietcombank')).toBeOnTheScreen();
    await user.type(screen.getByTestId('seller-account-number'), '0011 0012 34567');
    await user.type(screen.getByTestId('seller-account-name'), 'Nguyễn Minh Tâm');
    await user.press(screen.getByTestId('seller-save'));
    expect(saved(preferences)).toEqual({
      name: 'Điện lạnh Minh Tâm',
      phone: '0909000000',
      address: '',
      logo: null,
      bank: { bin: '970436', accountNumber: '0011001234567', accountName: 'NGUYEN MINH TAM' },
    });
    expect(services.notices.current()?.message).toBe('sellerProfile.saved');
    expect(mockBack).toHaveBeenCalled();
  });

  it('tài khoản nhập dở thì báo và không lưu', async () => {
    const user = userEvent.setup();
    const { preferences } = await setup();
    await user.type(screen.getByTestId('seller-account-number'), '0011001234567');
    await user.press(screen.getByTestId('seller-save'));
    expect(screen.getByTestId('seller-error')).toHaveTextContent('Chọn ngân hàng, nhập số tài khoản và tên chủ tài khoản để phiếu có mã VietQR.');
    expect(preferences.get(SELLER_PROFILE_KEY)).toBeUndefined();
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('AC 3: không nhập tài khoản vẫn lưu được hồ sơ, không có tài khoản', async () => {
    const user = userEvent.setup();
    const { preferences } = await setup();
    await user.type(screen.getByTestId('seller-name'), 'Tiệm may Lan');
    await user.press(screen.getByTestId('seller-save'));
    expect(saved(preferences)?.bank).toBeNull();
  });

  it('xem phiếu mẫu: lưu rồi mở màn xem trước với một báo giá mẫu', async () => {
    const user = userEvent.setup();
    await setup();
    await user.type(screen.getByTestId('seller-name'), 'Tiệm may Lan');
    await user.press(screen.getByTestId('seller-preview'));
    const [href] = mockPush.mock.calls[0] ?? [];
    expect(href.pathname).toBe('/document');
    expect(fromDocumentParams(href.params)?.kind).toBe('quote');
  });

  it('bản miễn phí: logo bị khóa, chạm thì mở màn Mua gói', async () => {
    const user = userEvent.setup();
    const { documents } = await setup();
    await user.press(screen.getByTestId('seller-logo-locked'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/purchase', params: { source: 'document-branding' } });
    expect(documents.pickLogo).not.toHaveBeenCalled();
  });

  it('có gói thì chọn được logo và lưu vào hồ sơ', async () => {
    const user = userEvent.setup();
    const logo = 'data:image/jpeg;base64,AAAA';
    const { preferences } = await setup({ entitlements: createMemoryEntitlements(['all']), logo });
    await user.press(screen.getByTestId('seller-logo-choose'));
    expect(screen.getByTestId('seller-logo')).toBeOnTheScreen();
    await user.press(screen.getByTestId('seller-save'));
    expect(saved(preferences)?.logo).toBe(logo);
  });
});
