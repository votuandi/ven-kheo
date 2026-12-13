// Sổ module: vỏ app chỉ đọc danh sách ở đây, không biết tên module cụ thể (quy tắc 7).
// Thêm module mới = thêm một thư mục src/modules/<ma>/ và một dòng trong src/modules/index.ts.
import type { ComponentType } from 'react';
import type { AndroidSymbol } from 'expo-symbols';
import type { SFSymbol } from 'sf-symbols-typescript';

import type { FeeTable } from '@/core/fee-table';
import type { RouteParams } from '@/core/handoff';
import type { TranslationKey } from '@/core/i18n';
import type { RecordHeadline, SavedRecord } from '@/core/records';
import type { TradeId, TradeSelection } from '@/core/trades';

/**
 * Tham số màn tính nhận từ vỏ app. `recordId` có khi mở lại một bản ghi đã lưu. `params` là các tham số
 * điều hướng còn lại, để module khác chuyển dữ liệu sang (src/core/handoff.ts).
 */
export type ModuleScreenProps = { recordId?: string; params?: RouteParams };

export type ModuleIcon = { ios: SFSymbol; android: AndroidSymbol };
/** Tông màu chủ đạo của tiện ích (xanh dương, xanh lá hoặc vàng cam) dùng cho icon và thẻ chính. */
export type ModuleTone = 'blue' | 'green' | 'gold';

type ModuleBase = {
  /** Mã module: chữ thường, gạch nối, trùng tên thư mục. Dùng trong route, bản ghi và đo lường. */
  id: string;
  /** Tên hiện trên thẻ. */
  title: TranslationKey;
  /** Mô tả một dòng. */
  summary: TranslationKey;
  icon: ModuleIcon;
  /** Tông màu chủ đạo của tiện ích; mặc định là xanh dương. */
  tone?: ModuleTone;
  /** Các nghề có dùng module này. */
  trades: readonly TradeId[];
};

export type AvailableModule = ModuleBase & {
  status: 'available';
  Screen: ComponentType<ModuleScreenProps>;
  /**
   * Con số chính của một bản ghi, tính lại từ số đã nhập bằng bảng phí hiện hành (US-08). Bỏ trống thì
   * danh sách hiện con số lúc lưu.
   */
  summarizeRecord?: (inputs: SavedRecord['inputs'], fees: FeeTable) => RecordHeadline;
};

export type ComingSoonModule = ModuleBase & { status: 'coming-soon' };

export type ModuleDefinition = AvailableModule | ComingSoonModule;

export type ModuleRegistry = {
  readonly all: readonly ModuleDefinition[];
  get(id: string): ModuleDefinition | undefined;
};

const MODULE_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** Dựng sổ từ danh sách đăng ký. Thứ tự trong danh sách là thứ tự hiện trên Trang chủ. */
export function createModuleRegistry(definitions: readonly ModuleDefinition[]): ModuleRegistry {
  const byId = new Map<string, ModuleDefinition>();
  for (const definition of definitions) {
    if (!MODULE_ID.test(definition.id)) throw new Error(`Mã module không hợp lệ: "${definition.id}"`);
    if (byId.has(definition.id)) throw new Error(`Mã module bị trùng: "${definition.id}"`);
    if (definition.trades.length === 0) throw new Error(`Module "${definition.id}" chưa khai báo nghề`);
    byId.set(definition.id, definition);
  }
  return { all: [...definitions], get: (id) => byId.get(id) };
}

export type HomeSections = {
  /** "Của bạn": module đang có của các nghề đã chọn. Phần tử đầu là module được tô nổi. */
  yours: AvailableModule[];
  /** "Khám phá": module đang có ngoài nghề đã chọn, rồi module sắp có. */
  explore: ModuleDefinition[];
};

/** Chia module thành hai mục của Trang chủ theo lựa chọn nghề (US-02, AC 1 và 2). */
export function homeSections(registry: ModuleRegistry, selection: TradeSelection): HomeSections {
  const available = registry.all.filter((m): m is AvailableModule => m.status === 'available');
  const comingSoon = registry.all.filter((m) => m.status === 'coming-soon');
  const chosen = selection.kind === 'chosen' ? new Set(selection.trades) : null;
  const yours = chosen ? available.filter((m) => m.trades.some((trade) => chosen.has(trade))) : available;
  // Chỉ chọn nghề chưa có module: hiện mọi module đang có (US-01, AC 6).
  if (yours.length === 0) return { yours: available, explore: comingSoon };
  const others = available.filter((m) => !yours.includes(m));
  return { yours, explore: [...others, ...comingSoon] };
}

/** Nghề có ít nhất một module đang có; nghề còn lại hiện "Sắp có" ở màn Chọn nghề (US-01). */
export function tradeHasModules(registry: ModuleRegistry, trade: TradeId): boolean {
  return registry.all.some((m) => m.status === 'available' && m.trades.includes(trade));
}

/** Bảng phí đã đổi từ lúc lưu bản ghi. Chỉ bản ghi của module dùng bảng phí mang `feeVersion`. */
export function feeChangedSince(record: SavedRecord, fees: FeeTable): boolean {
  return record.feeVersion !== undefined && record.feeVersion !== fees.version;
}

/**
 * Con số chính của bản ghi theo bảng phí hiện hành (US-08): bảng phí chưa đổi thì đúng là con số lúc lưu,
 * đã đổi thì module tính lại từ số đã nhập.
 */
export function currentHeadline(record: SavedRecord, registry: ModuleRegistry, fees: FeeTable): RecordHeadline {
  const module = registry.get(record.moduleId);
  if (!feeChangedSince(record, fees) || module?.status !== 'available' || !module.summarizeRecord) return record.headline;
  return module.summarizeRecord(record.inputs, fees);
}
