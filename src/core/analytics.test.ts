import { createLocalAnalytics } from '@/core/analytics';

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
