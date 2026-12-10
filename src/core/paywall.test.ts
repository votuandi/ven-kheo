import { createPaywall, paywallHref, parsePaywallSource } from '@/core/paywall';

describe('thao tác chờ màn Mua gói', () => {
  it('AC 2: đã được phép khi màn đóng thì hoàn tất đúng một lần', () => {
    const paywall = createPaywall();
    const resume = jest.fn();
    paywall.hold({ canResume: () => true, resume });
    paywall.settle();
    paywall.settle();
    expect(resume).toHaveBeenCalledTimes(1);
  });

  it('AC 3: chưa được phép thì bỏ thao tác, lần mua sau không chạy lại', () => {
    const paywall = createPaywall();
    const resume = jest.fn();
    let allowed = false;
    paywall.hold({ canResume: () => allowed, resume });
    paywall.settle();
    allowed = true;
    paywall.settle();
    expect(resume).not.toHaveBeenCalled();
  });

  it('thao tác giữ sau thay thao tác trước', () => {
    const paywall = createPaywall();
    const first = jest.fn();
    const second = jest.fn();
    paywall.hold({ canResume: () => true, resume: first });
    paywall.hold({ canResume: () => true, resume: second });
    paywall.settle();
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('Strict Mode gỡ rồi gắn lại màn trong cùng lượt thì không bỏ thao tác đang dở', async () => {
    const paywall = createPaywall();
    const resume = jest.fn();
    let allowed = false;
    paywall.hold({ canResume: () => allowed, resume });
    paywall.retain();
    paywall.release();
    paywall.retain();
    await Promise.resolve();
    allowed = true;
    paywall.release();
    await Promise.resolve();
    expect(resume).toHaveBeenCalledTimes(1);
  });

  it('đường tới màn Mua gói mang nơi mở; nơi mở lạ coi như từ Cài đặt', () => {
    expect(paywallHref('record-limit', 'lai-san')).toEqual({ pathname: '/purchase', params: { source: 'record-limit', module: 'lai-san' } });
    expect(paywallHref('settings')).toEqual({ pathname: '/purchase', params: { source: 'settings' } });
    expect(parsePaywallSource('remove-logo')).toBe('remove-logo');
    expect(parsePaywallSource('khác')).toBe('settings');
    expect(parsePaywallSource(undefined)).toBe('settings');
  });
});
