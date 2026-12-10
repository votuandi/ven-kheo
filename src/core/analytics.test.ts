import { analyticsAllowed, createLocalAnalytics, withConsent } from '@/core/analytics';

describe('createLocalAnalytics', () => {
  it('trackOnce chỉ ghi lần đầu của mỗi khóa trong phiên', () => {
    const analytics = createLocalAnalytics();
    analytics.trackOnce('lai-san', 'calc_completed', { module: 'lai-san', platform: 'tiktok' });
    analytics.trackOnce('lai-san', 'calc_completed', { module: 'lai-san', platform: 'shopee' });
    analytics.trackOnce('khuyen-mai', 'calc_completed', { module: 'khuyen-mai' });
    expect(analytics.entries()).toEqual([
      { event: 'calc_completed', props: { module: 'lai-san', platform: 'tiktok' } },
      { event: 'calc_completed', props: { module: 'khuyen-mai' } },
    ]);
  });

  it('track ghi mọi lần gọi', () => {
    const analytics = createLocalAnalytics();
    analytics.track('module_interest', { module: 'a' });
    analytics.track('module_interest', { module: 'a' });
    expect(analytics.entries()).toHaveLength(2);
  });
});

describe('công tắc gửi số liệu sử dụng (US-12)', () => {
  it('AC9: tắt thì ngừng gửi mọi sự kiện ngay từ lúc đó, bật lại thì gửi tiếp', () => {
    const inner = createLocalAnalytics();
    let enabled = true;
    const analytics = withConsent(inner, () => enabled);
    analytics.track('record_saved', { module: 'lai-san' });
    enabled = false;
    analytics.track('record_saved', { module: 'lai-san' });
    analytics.trackOnce('calc:lai-san', 'calc_completed', { module: 'lai-san' });
    expect(inner.entries()).toHaveLength(1);
    enabled = true;
    analytics.trackOnce('calc:lai-san', 'calc_completed', { module: 'lai-san' });
    expect(inner.entries().map((e) => e.event)).toEqual(['record_saved', 'calc_completed']);
  });

  it('chưa đặt thì mặc định bật', () => {
    expect(analyticsAllowed(undefined)).toBe(true);
    expect(analyticsAllowed(true)).toBe(true);
    expect(analyticsAllowed(false)).toBe(false);
  });
});
