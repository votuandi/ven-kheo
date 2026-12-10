import { act, render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { NOTICE_MS, NoticeHost } from '@/components/notice-host';
import { makeServices } from '@/test/services';

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };

describe('Thông báo một câu (US-11, AC 3)', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('hiện lý do trên màn đang mở rồi tự ẩn', async () => {
    const { services, wrapper: Services } = makeServices();
    const Wrapper = ({ children }: { children: ReactNode }) => (
      <SafeAreaProvider initialMetrics={metrics}>
        <Services>{children}</Services>
      </SafeAreaProvider>
    );
    await render(<NoticeHost />, { wrapper: Wrapper });
    expect(screen.queryByTestId('notice')).toBeNull();
    await act(async () => services.notices.show('purchase.cancelled'));
    expect(screen.getByTestId('notice')).toHaveTextContent('Bạn đã hủy, chưa mua gói nào.');
    await act(async () => jest.advanceTimersByTime(NOTICE_MS));
    expect(screen.queryByTestId('notice')).toBeNull();
  });
});
