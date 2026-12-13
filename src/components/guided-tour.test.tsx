import { render, screen, userEvent } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { GuidedTourModal } from '@/components/guided-tour';
import { buildHomeTourSteps } from '@/core/guided-tour';
import { ThemeProvider } from '@/theme';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

const Wrapper = ({ children }: { children: ReactNode }) => (
  <SafeAreaProvider initialMetrics={initialMetrics}>
    <ThemeProvider>{children}</ThemeProvider>
  </SafeAreaProvider>
);

describe('GuidedTourModal', () => {
  it('hiển thị lần lượt Sâu và Shoe qua từng bước, hỗ trợ Quay lại và hoàn tất', async () => {
    const onComplete = jest.fn();
    const onSkip = jest.fn();
    const steps = buildHomeTourSteps();

    await render(
      <GuidedTourModal visible steps={steps} onComplete={onComplete} onSkip={onSkip} />,
      { wrapper: Wrapper },
    );

    // Bước 1: Sâu
    expect(screen.getByTestId('guided-tour-guider-badge')).toHaveTextContent('Sâu');
    expect(screen.getByTestId('guided-tour-mascot-sau')).toBeOnTheScreen();
    expect(screen.getByTestId('guided-tour-counter')).toHaveTextContent('Bước 1/4');
    expect(screen.queryByTestId('guided-tour-back')).toBeNull();

    // Bước 2: Shoe
    await userEvent.press(screen.getByTestId('guided-tour-next'));
    expect(screen.getByTestId('guided-tour-guider-badge')).toHaveTextContent('Shoe');
    expect(screen.getByTestId('guided-tour-mascot-shoe')).toBeOnTheScreen();
    expect(screen.getByTestId('guided-tour-counter')).toHaveTextContent('Bước 2/4');

    // Quay lại bước 1: Sâu
    await userEvent.press(screen.getByTestId('guided-tour-back'));
    expect(screen.getByTestId('guided-tour-guider-badge')).toHaveTextContent('Sâu');
    expect(screen.getByTestId('guided-tour-counter')).toHaveTextContent('Bước 1/4');

    // Đi tiếp tới bước 4 (Shoe) và bấm Bắt đầu
    await userEvent.press(screen.getByTestId('guided-tour-next'));
    await userEvent.press(screen.getByTestId('guided-tour-next'));
    expect(screen.getByTestId('guided-tour-guider-badge')).toHaveTextContent('Sâu');
    expect(screen.getByTestId('guided-tour-counter')).toHaveTextContent('Bước 3/4');

    await userEvent.press(screen.getByTestId('guided-tour-next'));
    expect(screen.getByTestId('guided-tour-guider-badge')).toHaveTextContent('Shoe');
    expect(screen.getByTestId('guided-tour-counter')).toHaveTextContent('Bước 4/4');
    expect(screen.getByTestId('guided-tour-next')).toHaveTextContent('Bắt đầu');

    await userEvent.press(screen.getByTestId('guided-tour-next'));
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onSkip).not.toHaveBeenCalled();
  });

  it('gọi onSkip khi chạm Bỏ qua', async () => {
    const onComplete = jest.fn();
    const onSkip = jest.fn();

    await render(
      <GuidedTourModal visible steps={buildHomeTourSteps()} onComplete={onComplete} onSkip={onSkip} />,
      { wrapper: Wrapper },
    );

    await userEvent.press(screen.getByTestId('guided-tour-skip'));
    expect(onSkip).toHaveBeenCalledTimes(1);
    expect(onComplete).not.toHaveBeenCalled();
  });
});
