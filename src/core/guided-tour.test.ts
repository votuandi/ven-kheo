import {
  buildHomeTourSteps,
  buildModuleTourSteps,
  guiderForStep,
  isHomeTourNeeded,
  isModuleTourNeeded,
  markHomeTourSeen,
  markModuleTourSeen,
  parseGuidedTourState,
  resetGuidedTour,
} from '@/core/guided-tour';

describe('guided-tour', () => {
  it('luân phiên người hướng dẫn lần lượt là Sâu rồi Shoe', () => {
    expect([0, 1, 2, 3].map(guiderForStep)).toEqual(['sau', 'shoe', 'sau', 'shoe']);
  });

  it('trạng thái mặc định khi chưa có dữ liệu là cần xem cả Trang chủ và mọi tiện ích', () => {
    const state = parseGuidedTourState(undefined);
    expect(isHomeTourNeeded(state)).toBe(true);
    expect(isModuleTourNeeded(state, 'lai-san')).toBe(true);
    expect(isModuleTourNeeded(state, 'chi-tieu')).toBe(true);
  });

  it('đọc an toàn dữ liệu lỗi hoặc không đúng cấu trúc', () => {
    expect(parseGuidedTourState(null)).toEqual({ homeSeen: false, seenModules: [] });
    expect(parseGuidedTourState('invalid')).toEqual({ homeSeen: false, seenModules: [] });
    expect(parseGuidedTourState({ homeSeen: true, seenModules: ['lai-san', 123, 'lai-san', ''] })).toEqual({
      homeSeen: true,
      seenModules: ['lai-san'],
    });
  });

  it('đánh dấu đã xem Trang chủ và từng tiện ích độc lập, đặt lại được về ban đầu', () => {
    const initial = parseGuidedTourState(undefined);
    const afterHome = markHomeTourSeen(initial);
    expect(isHomeTourNeeded(afterHome)).toBe(false);
    expect(isModuleTourNeeded(afterHome, 'lai-san')).toBe(true);

    const afterLaiSan = markModuleTourSeen(afterHome, 'lai-san');
    expect(isModuleTourNeeded(afterLaiSan, 'lai-san')).toBe(false);
    expect(isModuleTourNeeded(afterLaiSan, 'chi-tieu')).toBe(true);
    // Đánh dấu lại cùng tiện ích không tạo bản trùng
    expect(markModuleTourSeen(afterLaiSan, 'lai-san')).toBe(afterLaiSan);

    const reset = resetGuidedTour();
    expect(isHomeTourNeeded(reset)).toBe(true);
    expect(isModuleTourNeeded(reset, 'lai-san')).toBe(true);
  });

  it('hướng dẫn Trang chủ có 4 bước với Sâu và Shoe luân phiên', () => {
    const steps = buildHomeTourSteps();
    expect(steps).toHaveLength(4);
    expect(steps.map((s) => s.guider)).toEqual(['sau', 'shoe', 'sau', 'shoe']);
    expect(steps[0]?.title).toContain('Sâu');
    expect(steps[1]?.title).toContain('Shoe');
  });

  it('hướng dẫn tiện ích dùng mẹo riêng cho tiện ích có sẵn và fallback cho tiện ích mới', () => {
    const laiSanSteps = buildModuleTourSteps({
      id: 'lai-san',
      title: 'modules.lai-san.title',
      summary: 'modules.lai-san.summary',
    });
    expect(laiSanSteps).toHaveLength(3);
    expect(laiSanSteps.map((s) => s.guider)).toEqual(['sau', 'shoe', 'sau']);
    expect(laiSanSteps[0]?.title).toBe('Làm quen với Lãi sàn');
    expect(laiSanSteps[0]?.body).toContain('Chọn sàn, nhập giá bán');

    const customSteps = buildModuleTourSteps({
      id: 'module-moi-chua-co-meo',
      title: 'modules.quang-cao.title',
      summary: 'modules.quang-cao.summary',
    });
    expect(customSteps[0]?.body).toContain('Nhập các con số thực tế vào từng dòng');
  });
});
