import { act, fireEvent, render, screen, userEvent, within } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { AdsProvider, RewardedOutcome } from '@/core/ads';
import { createMemoryEntitlements, type Entitlements } from '@/core/entitlements';
import { formatSignedMoney } from '@/core/money';
import type { ShareContent, ShareLine } from '@/core/share';
import { makeImageExport, makeServices } from '@/test/services';

import { ShareScreen } from '.';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));

beforeEach(() => mockPush.mockClear());

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };

const money = (key: string, label: string, amount: number, group?: ShareLine['group']): ShareLine => ({
  key,
  label,
  value: formatSignedMoney(amount),
  amount,
  group,
});

// Ví dụ mockup 09.
const content: ShareContent = {
  moduleId: 'lai-san',
  title: 'Áo thun cổ tròn',
  context: 'TikTok Shop',
  headline: { label: 'Lãi thật mỗi đơn', value: '+37.000 đ', loss: false, secondary: { label: 'Biên lãi', value: '24,7%' } },
  lines: [
    { key: 'price', label: 'Giá bán', value: '150.000 đ' },
    money('cost', 'Giá vốn', -70000, 'cost'),
    money('fees', 'Phí sàn', -18000),
    money('voucher', 'Voucher shop chịu', -10000),
    money('adsPerOrder', 'Quảng cáo mỗi đơn', -12000),
    money('packaging', 'Đóng gói', -3000, 'other'),
  ],
};

async function setup(options: { content?: ShareContent | null; entitlements?: Entitlements; ads?: AdsProvider } = {}) {
  const imageExport = makeImageExport();
  // 11/11/2026 theo giờ máy.
  const services = makeServices({ imageExport, now: () => new Date(2026, 10, 11, 9).getTime(), ...(options.entitlements ? { entitlements: options.entitlements } : {}), ...(options.ads ? { ads: options.ads } : {}) });
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <SafeAreaProvider initialMetrics={metrics}>
      <services.wrapper>{children}</services.wrapper>
    </SafeAreaProvider>
  );
  await render(<ShareScreen content={options.content === undefined ? content : options.content} />, { wrapper: Wrapper });
  return { ...services, imageExport };
}

const card = () => within(screen.getByTestId('share-card'));

describe('Xem trước ảnh (US-09)', () => {
  it('hiện tên sản phẩm, sàn, ngày tính, con số chính, các dòng chi phí và logo', async () => {
    await setup();
    expect(card().getByText('TikTok Shop · 11/11/2026')).toBeOnTheScreen();
    expect(card().getByText('Áo thun cổ tròn')).toBeOnTheScreen();
    expect(card().getByTestId('share-card-value')).toHaveTextContent('+37.000 đ');
    expect(card().getByTestId('share-card-secondary')).toHaveTextContent('24,7%');
    expect(card().getByTestId('share-line-cost')).toHaveTextContent('−70.000 đ');
    expect(card().getByTestId('share-line-fees')).toHaveTextContent('−18.000 đ');
    expect(card().getByTestId('share-card-logo')).toBeOnTheScreen();
  });

  it('AC 4: bật "Ẩn giá vốn" thì không còn dòng giá vốn; lãi không đổi', async () => {
    await setup();
    await fireEvent(screen.getByTestId('share-hide-cost'), 'valueChange', true);
    expect(card().queryByText('Giá vốn')).toBeNull();
    expect(card().queryByText('Đóng gói')).toBeNull();
    expect(card().getByText('Chi phí khác')).toBeOnTheScreen();
    expect(card().getByTestId('share-line-other-costs')).toHaveTextContent('−73.000 đ');
    expect(card().getByTestId('share-card-value')).toHaveTextContent('+37.000 đ');
  });

  it('không có dòng giá vốn thì không hiện công tắc', async () => {
    await setup({ content: { ...content, lines: [{ key: 'price', label: 'Giá bán', value: '150.000 đ' }] } });
    expect(screen.queryByTestId('share-hide-cost')).toBeNull();
  });

  it('AC 7: kết quả lỗ thì ảnh có chữ "Lỗ" và dấu trừ', async () => {
    await setup({ content: { ...content, headline: { label: 'Lỗ mỗi đơn', value: '−4.000 đ', loss: true } } });
    expect(card().getByText('Lỗ mỗi đơn')).toBeOnTheScreen();
    expect(card().getByTestId('share-card-value')).toHaveTextContent('−4.000 đ');
  });

  it('nội dung hỏng thì báo không tìm thấy, không treo', async () => {
    await setup({ content: null });
    expect(screen.getByText('Không tìm thấy phép tính này.')).toBeOnTheScreen();
  });
});

describe('Bỏ logo (US-09, AC 5)', () => {
  it('chưa mua gói: hiện khóa, chạm mở màn Mua gói, ảnh vẫn có logo', async () => {
    await setup();
    expect(screen.getByTestId('share-logo-lock')).toBeOnTheScreen();
    expect(screen.queryByTestId('share-remove-logo')).toBeNull();
    await userEvent.press(screen.getByTestId('share-remove-logo-locked'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/purchase', params: { source: 'remove-logo' } });
    expect(card().getByTestId('share-card-logo')).toBeOnTheScreen();
  });

  it('US-11 AC 2: mua gói xong, màn Mua gói đóng thì Bỏ logo được bật luôn', async () => {
    const { services } = await setup();
    await userEvent.press(screen.getByTestId('share-remove-logo-locked'));
    await act(async () => {
      services.entitlements.grant(['seller']);
      services.paywall.settle();
    });
    expect(screen.getByTestId('share-remove-logo')).toHaveProp('value', true);
    expect(card().queryByTestId('share-card-logo')).toBeNull();
  });

  it('US-11 AC 3: đóng màn Mua gói không mua thì vẫn có logo', async () => {
    const { services } = await setup();
    await userEvent.press(screen.getByTestId('share-remove-logo-locked'));
    await act(async () => services.paywall.settle());
    expect(screen.getByTestId('share-logo-lock')).toBeOnTheScreen();
    expect(card().getByTestId('share-card-logo')).toBeOnTheScreen();
  });

  it('đã mua gói: tắt được logo', async () => {
    await setup({ entitlements: createMemoryEntitlements(['seller']) });
    expect(screen.queryByTestId('share-logo-lock')).toBeNull();
    await fireEvent(screen.getByTestId('share-remove-logo'), 'valueChange', true);
    expect(card().queryByTestId('share-card-logo')).toBeNull();
  });
});

describe('Chia sẻ và lưu ảnh', () => {
  it('Chia sẻ: chụp khung ảnh rồi mở bảng chia sẻ; sự kiện chỉ có mã module và kiểu (AC 8)', async () => {
    const { imageExport, analytics } = await setup();
    await userEvent.press(screen.getByTestId('share-send'));
    expect(imageExport.capture).toHaveBeenCalledTimes(1);
    expect(imageExport.share).toHaveBeenCalledWith('file:///tmp/ket-qua.png');
    expect(analytics.entries()).toEqual([{ event: 'result_shared', props: { module: 'lai-san', kind: 'share' } }]);
  });

  it('Lưu ảnh được phép: báo đã lưu và gửi sự kiện kiểu lưu', async () => {
    const { imageExport, analytics } = await setup();
    await userEvent.press(screen.getByTestId('share-save'));
    expect(imageExport.save).toHaveBeenCalledWith('file:///tmp/ket-qua.png');
    expect(screen.getByTestId('share-status-saved')).toHaveTextContent('Đã lưu ảnh vào thư viện.');
    expect(analytics.entries()).toEqual([{ event: 'result_shared', props: { module: 'lai-san', kind: 'save' } }]);
  });

  it('AC 6: bị từ chối quyền thì hướng dẫn mở quyền, có nút mở Cài đặt, không gửi sự kiện', async () => {
    const { imageExport, analytics } = await setup();
    imageExport.save.mockResolvedValueOnce('denied');
    await userEvent.press(screen.getByTestId('share-save'));
    expect(screen.getByTestId('share-status-denied')).toHaveTextContent(/Mở Cài đặt, chọn Quyền rồi bật Ảnh/);
    await userEvent.press(screen.getByTestId('share-open-settings'));
    expect(imageExport.openSettings).toHaveBeenCalledTimes(1);
    expect(analytics.entries()).toEqual([]);
    // Màn vẫn dùng được: thử lại sau khi bật quyền.
    await userEvent.press(screen.getByTestId('share-save'));
    expect(screen.getByTestId('share-status-saved')).toBeOnTheScreen();
  });

  it('chụp ảnh lỗi thì báo thử lại, không treo', async () => {
    const { imageExport, analytics } = await setup();
    imageExport.capture.mockRejectedValueOnce(new Error('capture'));
    await userEvent.press(screen.getByTestId('share-send'));
    expect(screen.getByTestId('share-status-failed')).toBeOnTheScreen();
    expect(imageExport.share).not.toHaveBeenCalled();
    expect(analytics.entries()).toEqual([]);
    await act(async () => {});
    expect(screen.getByTestId('share-send')).toBeEnabled();
  });
});

describe('Quảng cáo có thưởng (US-11, AC 8)', () => {
  const rewardedAds = (outcome: RewardedOutcome): AdsProvider => ({
    Banner: null,
    rewardedAvailable: () => true,
    showRewarded: jest.fn(async () => outcome),
  });

  it('xem hết quảng cáo thì đúng một ảnh kế tiếp không logo', async () => {
    const { imageExport } = await setup({ ads: rewardedAds('rewarded') });
    expect(card().getByTestId('share-card-logo')).toBeOnTheScreen();
    await userEvent.press(screen.getByTestId('share-rewarded'));
    expect(card().queryByTestId('share-card-logo')).toBeNull();
    expect(screen.getByTestId('share-rewarded')).toBeDisabled();
    await userEvent.press(screen.getByTestId('share-send'));
    expect(imageExport.share).toHaveBeenCalledTimes(1);
    // Lượt thưởng đã dùng: ảnh sau có logo lại.
    expect(card().getByTestId('share-card-logo')).toBeOnTheScreen();
  });

  it('bị từ chối quyền lưu thì chưa xuất ảnh, giữ lượt thưởng', async () => {
    const { imageExport } = await setup({ ads: rewardedAds('rewarded') });
    imageExport.save.mockResolvedValueOnce('denied');
    await userEvent.press(screen.getByTestId('share-rewarded'));
    await userEvent.press(screen.getByTestId('share-save'));
    expect(card().queryByTestId('share-card-logo')).toBeNull();
  });

  it.each(['skipped', 'unavailable'] as const)('quảng cáo %s thì không thưởng, ảnh vẫn có logo', async (outcome) => {
    await setup({ ads: rewardedAds(outcome) });
    await userEvent.press(screen.getByTestId('share-rewarded'));
    expect(card().getByTestId('share-card-logo')).toBeOnTheScreen();
    expect(screen.getByTestId('share-rewarded')).toBeEnabled();
  });

  it('không có quảng cáo có thưởng hoặc đã mua gói thì không đề nghị xem', async () => {
    await setup();
    expect(screen.queryByTestId('share-rewarded')).toBeNull();
    await setup({ ads: rewardedAds('rewarded'), entitlements: createMemoryEntitlements(['seller']) });
    expect(screen.queryByTestId('share-rewarded')).toBeNull();
  });
});
