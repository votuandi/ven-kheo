// Sao lưu và khôi phục dữ liệu qua tệp (US-12). Bản 1.0 không có tài khoản hay máy chủ, nên tệp sao lưu là cách
// duy nhất để chuyển dữ liệu sang máy mới. Hàm thuần: đọc, kiểm, nâng phiên bản và trộn dữ liệu; màn Cài đặt
// lo chọn tệp, hỏi xác nhận và ghi vào kho.
import { ANALYTICS_CONSENT_KEY } from '@/core/analytics';
import { ENTITLEMENTS_KEY } from '@/core/entitlements';
import type { PreferenceValue } from '@/core/preferences';
import { parseSavedRecord, type SavedRecord } from '@/core/records';
import { SELLER_PROFILE_KEY } from '@/core/seller-profile';

/** Dấu nhận tệp sao lưu của Vén Khéo. */
export const BACKUP_FORMAT = 'ven-kheo-backup';

/** Phiên bản lược đồ tệp sao lưu hiện tại (AC 3). Tăng khi cấu trúc đổi, kèm một bước nâng cấp. */
export const BACKUP_SCHEMA_VERSION = 1;

/**
 * Bước nâng tệp cũ: khóa `n` đưa dữ liệu từ phiên bản n lên n + 1. Đổi lược đồ thì thêm bước, không sửa bước cũ,
 * để app đọc được tệp của mọi phiên bản cũ hơn (AC 3).
 */
export type BackupUpgrades = Readonly<Record<number, (data: Record<string, unknown>) => Record<string, unknown>>>;
export const BACKUP_UPGRADES: BackupUpgrades = {};

/**
 * Cài đặt gắn với máy, không đi theo tệp: gói đã mua (khôi phục qua store, US-11) và lựa chọn gửi số liệu sử dụng.
 * Khôi phục hay xóa toàn bộ dữ liệu đều giữ nguyên chúng (AC 8).
 */
export const DEVICE_ONLY_KEYS: readonly string[] = [ENTITLEMENTS_KEY, ANALYTICS_CONSENT_KEY];

/**
 * Dữ liệu chỉ lưu trong máy, không ghi ra tệp: hồ sơ người bán có tài khoản ngân hàng (US-15, AC 5). Khôi phục
 * giữ nguyên chúng; "Xóa toàn bộ dữ liệu" xóa chúng như cài đặt khác.
 */
export const LOCAL_ONLY_KEYS: readonly string[] = [SELLER_PROFILE_KEY];

const NOT_PORTABLE: readonly string[] = [...DEVICE_ONLY_KEYS, ...LOCAL_ONLY_KEYS];

export type Preferences = Readonly<Record<string, PreferenceValue>>;

export type BackupData = {
  /** Bản ghi đã lưu, kể cả mức phí người dùng tự sửa (nằm trong `inputs`). */
  records: readonly SavedRecord[];
  /** Cài đặt nhớ cho lần sau: kho vật tư, giá công, lựa chọn nghề. */
  preferences: Preferences;
};

export type BackupFile = BackupData & {
  format: typeof BACKUP_FORMAT;
  schemaVersion: number;
  /** Mốc tạo tệp, mili giây. */
  createdAt: number;
  appVersion: string;
};

function portablePreferences(preferences: Preferences): Record<string, PreferenceValue> {
  const out: Record<string, PreferenceValue> = {};
  for (const [key, value] of Object.entries(preferences)) if (!NOT_PORTABLE.includes(key)) out[key] = value;
  return out;
}

export function createBackup(data: BackupData, meta: { now: number; appVersion: string }): BackupFile {
  return {
    format: BACKUP_FORMAT,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    createdAt: meta.now,
    appVersion: meta.appVersion,
    records: [...data.records],
    preferences: portablePreferences(data.preferences),
  };
}

export function serializeBackup(file: BackupFile): string {
  return JSON.stringify(file);
}

/** `invalid`: tệp hỏng hoặc không phải tệp sao lưu. `newer`: tệp từ bản app mới hơn, chưa đọc được. */
export type BackupParseResult = { ok: true; backup: BackupFile } | { ok: false; reason: 'invalid' | 'newer' };

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * Đọc tệp sao lưu. Tệp hỏng, sai định dạng hay có một bản ghi sai thì từ chối cả tệp, để dữ liệu hiện có giữ
 * nguyên (AC 4). Tệp phiên bản cũ được nâng dần lên phiên bản hiện tại (AC 3).
 */
export function parseBackup(
  text: string,
  { current = BACKUP_SCHEMA_VERSION, upgrades = BACKUP_UPGRADES }: { current?: number; upgrades?: BackupUpgrades } = {},
): BackupParseResult {
  let raw: unknown;
  try {
    // Bỏ BOM nếu trình sửa tệp đã thêm vào.
    raw = JSON.parse(text.replace(/^﻿/, ''));
  } catch {
    return { ok: false, reason: 'invalid' };
  }
  if (!isObject(raw) || raw.format !== BACKUP_FORMAT) return { ok: false, reason: 'invalid' };
  const version = raw.schemaVersion;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) return { ok: false, reason: 'invalid' };
  if (version > current) return { ok: false, reason: 'newer' };

  let data: Record<string, unknown> = raw;
  for (let step = version; step < current; step++) {
    const upgrade = upgrades[step];
    if (!upgrade) return { ok: false, reason: 'invalid' };
    try {
      data = upgrade(data);
    } catch {
      return { ok: false, reason: 'invalid' };
    }
  }

  const { records, preferences, createdAt, appVersion } = data;
  if (!Array.isArray(records) || !isObject(preferences)) return { ok: false, reason: 'invalid' };
  const parsed: SavedRecord[] = [];
  const ids = new Set<string>();
  for (const value of records) {
    const record = parseSavedRecord(value);
    if (!record || ids.has(record.id)) return { ok: false, reason: 'invalid' };
    ids.add(record.id);
    parsed.push(record);
  }
  return {
    ok: true,
    backup: {
      format: BACKUP_FORMAT,
      schemaVersion: current,
      createdAt: typeof createdAt === 'number' ? createdAt : 0,
      appVersion: typeof appVersion === 'string' ? appVersion : '',
      records: parsed,
      preferences: portablePreferences(preferences as Preferences),
    },
  };
}

/** `merge`: gộp với dữ liệu hiện có. `replace`: thay toàn bộ bằng dữ liệu trong tệp (AC 5 hỏi xác nhận lần hai). */
export type RestoreMode = 'merge' | 'replace';

function keepDeviceOnly(current: Preferences, keys: readonly string[] = DEVICE_ONLY_KEYS): Record<string, PreferenceValue> {
  const out: Record<string, PreferenceValue> = {};
  for (const key of keys) {
    const value = current[key];
    if (value !== undefined) out[key] = value;
  }
  return out;
}

const idOf = (value: PreferenceValue): string | null =>
  isObject(value) && typeof (value as Record<string, unknown>).id === 'string' ? ((value as Record<string, unknown>).id as string) : null;

/** Gộp hai danh sách: giữ mục đang có, thêm mục có mã chưa có (ví dụ vật tư trong kho). */
function mergeList(current: readonly PreferenceValue[], incoming: readonly PreferenceValue[]): readonly PreferenceValue[] {
  const ids = new Set(current.map(idOf).filter((id): id is string => id !== null));
  return [...current, ...incoming.filter((item) => {
    const id = idOf(item);
    return id !== null && !ids.has(id);
  })];
}

/**
 * Dữ liệu sau khi khôi phục. Gộp: bản ghi trùng mã giữ bản sửa sau cùng, cài đặt đang có giữ nguyên, danh sách
 * có mã (kho vật tư) thêm mục còn thiếu. Thay thế: dữ liệu trong tệp, chỉ giữ cài đặt gắn với máy.
 */
export function planRestore(current: BackupData, backup: BackupData, mode: RestoreMode): BackupData {
  if (mode === 'replace') {
    return { records: [...backup.records], preferences: { ...portablePreferences(backup.preferences), ...keepDeviceOnly(current.preferences, NOT_PORTABLE) } };
  }
  const records = new Map(current.records.map((record) => [record.id, record]));
  for (const record of backup.records) {
    const existing = records.get(record.id);
    if (!existing || record.savedAt > existing.savedAt) records.set(record.id, record);
  }
  const preferences: Record<string, PreferenceValue> = { ...current.preferences };
  for (const [key, value] of Object.entries(portablePreferences(backup.preferences))) {
    const existing = preferences[key];
    if (existing === undefined) preferences[key] = value;
    else if (Array.isArray(existing) && Array.isArray(value)) preferences[key] = mergeList(existing, value);
  }
  return { records: [...records.values()], preferences };
}

/** Dữ liệu sau "Xóa toàn bộ dữ liệu": không còn bản ghi hay cài đặt, trừ gói đã mua và lựa chọn gửi số liệu (AC 8). */
export function planErase(current: BackupData): BackupData {
  return { records: [], preferences: keepDeviceOnly(current.preferences) };
}

/** Tên tệp theo ngày trên máy: `ven-kheo-sao-luu-2026-12-10.json`. */
export function datedFileName(prefix: string, extension: string, now: number): string {
  const date = new Date(now);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${prefix}-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}.${extension}`;
}
