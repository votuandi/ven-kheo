// Trạng thái và nội dung hướng dẫn từng bước (Guided Tour) với hai nhân vật dẫn tour lần lượt là Sâu và Shoe.
// Lưu trong PreferenceStore (SQLite) dưới một khóa duy nhất để nhớ lần đầu vào app và lần đầu mở từng tiện ích.
import { t, type TranslationKey } from '@/core/i18n';
import type { ModuleDefinition } from '@/core/module-registry';
import type { PreferenceValue } from '@/core/preferences';
import vi from '@/locales/vi.json';

export const GUIDED_TOUR_KEY = 'guidedTour.v1';

export type TourGuider = 'sau' | 'shoe';
export type TourPlacement = 'top' | 'middle' | 'bottom';

export type TourStep = {
  readonly id: string;
  readonly guider: TourGuider;
  readonly placement: TourPlacement;
  readonly title: string;
  readonly body: string;
};

export type GuidedTourState = {
  readonly homeSeen: boolean;
  readonly seenModules: readonly string[];
};

const INITIAL_STATE: GuidedTourState = {
  homeSeen: false,
  seenModules: [],
};

/** Người dẫn tour luân phiên theo thứ tự bước: Sâu ở bước 1, 3, ...; Shoe ở bước 2, 4, ... */
export function guiderForStep(stepIndex: number): TourGuider {
  return stepIndex % 2 === 0 ? 'sau' : 'shoe';
}

/** Đọc trạng thái hướng dẫn từ PreferenceStore; dữ liệu thiếu hoặc lỗi đều về trạng thái chưa xem. */
export function parseGuidedTourState(raw: PreferenceValue | undefined): GuidedTourState {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return INITIAL_STATE;
  }
  const record = raw as Readonly<Record<string, PreferenceValue>>;
  const homeSeen = record.homeSeen === true;
  const rawModules = record.seenModules;
  const seenModules: string[] = [];
  if (Array.isArray(rawModules)) {
    for (const item of rawModules) {
      if (typeof item === 'string' && item.length > 0 && !seenModules.includes(item)) {
        seenModules.push(item);
      }
    }
  }
  return { homeSeen, seenModules };
}

export function isHomeTourNeeded(state: GuidedTourState): boolean {
  return !state.homeSeen;
}

export function isModuleTourNeeded(state: GuidedTourState, moduleId: string): boolean {
  return !state.seenModules.includes(moduleId);
}

export function markHomeTourSeen(state: GuidedTourState): GuidedTourState {
  if (state.homeSeen) return state;
  return { ...state, homeSeen: true };
}

export function markModuleTourSeen(state: GuidedTourState, moduleId: string): GuidedTourState {
  if (state.seenModules.includes(moduleId)) return state;
  return { ...state, seenModules: [...state.seenModules, moduleId] };
}

/** Đặt lại toàn bộ hướng dẫn để người dùng xem lại từ đầu (từ màn Cài đặt). */
export function resetGuidedTour(): GuidedTourState {
  return INITIAL_STATE;
}

/** Trạng thái đã xem toàn bộ (dùng cho test các màn khác để lớp phủ không che nút). */
export function completedGuidedTour(moduleIds: readonly string[] = []): GuidedTourState {
  return { homeSeen: true, seenModules: [...moduleIds] };
}

/** 4 bước hướng dẫn lần đầu vào Trang chủ, lần lượt do Sâu và Shoe dẫn dắt. */
export function buildHomeTourSteps(): readonly TourStep[] {
  return [
    {
      id: 'home-hero',
      guider: guiderForStep(0),
      placement: 'top',
      title: t('guidedTour.home.heroTitle'),
      body: t('guidedTour.home.heroBody'),
    },
    {
      id: 'home-category',
      guider: guiderForStep(1),
      placement: 'middle',
      title: t('guidedTour.home.categoryTitle'),
      body: t('guidedTour.home.categoryBody'),
    },
    {
      id: 'home-bento',
      guider: guiderForStep(2),
      placement: 'middle',
      title: t('guidedTour.home.bentoTitle'),
      body: t('guidedTour.home.bentoBody'),
    },
    {
      id: 'home-tabs',
      guider: guiderForStep(3),
      placement: 'bottom',
      title: t('guidedTour.home.tabsTitle'),
      body: t('guidedTour.home.tabsBody'),
    },
  ];
}

const moduleTipKeys = vi.guidedTour.moduleTips as Readonly<Record<string, string>>;

function moduleTip(moduleId: string): string {
  if (Object.hasOwn(moduleTipKeys, moduleId)) {
    return t(`guidedTour.moduleTips.${moduleId}` as TranslationKey);
  }
  return t('guidedTour.moduleDefault.defaultTip');
}

/**
 * 3 bước hướng dẫn lần đầu mở một tiện ích bất kỳ, luân phiên Sâu → Shoe → Sâu.
 * Tự dùng mẹo riêng của tiện ích nếu có, hoặc nội dung mặc định từ tên và mô tả trong sổ module.
 */
export function buildModuleTourSteps(
  module: Pick<ModuleDefinition, 'id' | 'title' | 'summary'>,
): readonly TourStep[] {
  const moduleName = t(module.title);
  const summary = t(module.summary);
  const tip = moduleTip(module.id);

  return [
    {
      id: `module-${module.id}-intro`,
      guider: guiderForStep(0),
      placement: 'top',
      title: t('guidedTour.moduleDefault.introTitle', { module: moduleName }),
      body: t('guidedTour.moduleDefault.introBody', { summary, tip }),
    },
    {
      id: `module-${module.id}-result`,
      guider: guiderForStep(1),
      placement: 'middle',
      title: t('guidedTour.moduleDefault.resultTitle'),
      body: t('guidedTour.moduleDefault.resultBody'),
    },
    {
      id: `module-${module.id}-save`,
      guider: guiderForStep(2),
      placement: 'bottom',
      title: t('guidedTour.moduleDefault.saveTitle'),
      body: t('guidedTour.moduleDefault.saveBody'),
    },
  ];
}
