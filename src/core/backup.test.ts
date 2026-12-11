import { ANALYTICS_CONSENT_KEY } from '@/core/analytics';
import {
  BACKUP_FORMAT,
  BACKUP_SCHEMA_VERSION,
  createBackup,
  datedFileName,
  parseBackup,
  planErase,
  planRestore,
  serializeBackup,
  type BackupData,
} from '@/core/backup';
import { ENTITLEMENTS_KEY } from '@/core/entitlements';
import { createMemoryKeyValueStore } from '@/core/fee-config';
import { createPreferenceStore } from '@/core/preferences';
import { createMemoryRecordPersistence, createRecordStore, type SavedRecord } from '@/core/records';
import { SELLER_PROFILE_KEY } from '@/core/seller-profile';

import fixtureV1 from '@/test/backup-v1.json';

const record = (id: string, savedAt: number, extra: Partial<SavedRecord> = {}): SavedRecord => ({
  id,
  moduleId: 'lai-san',
  name: `Sản phẩm ${id}`,
  createdAt: 1,
  savedAt,
  inputs: { platform: 'shopee', price: 150000, 'fee.commission': '4,5' },
  headline: { value: 37000, kind: 'profit' },
  ...extra,
});

const library = [
  { id: 'm1', name: 'Sáp đậu nành', packPrice: 120000, packSize: 1, packUnit: 'kg' },
  { id: 'm2', name: 'Bấc nến', packPrice: 30000, packSize: 50, packUnit: 'cai' },
];

const original: BackupData = {
  records: [record('r1', 10, { detail: 'Shopee', feeVersion: 14 }), record('r2', 20, { moduleId: 'gia-handmade', headline: { value: 213000, kind: 'amount' } })],
  preferences: {
    trades: { kind: 'chosen', trades: ['handmade'] },
    'gia-handmade.materials': library,
    'gia-handmade.settings': { laborRate: 60000 },
    [ENTITLEMENTS_KEY]: { owned: ['seller'] },
    [ANALYTICS_CONSENT_KEY]: false,
  },
};

const text = () => serializeBackup(createBackup(original, { now: 5, appVersion: '1.0.0' }));

describe('sao lưu', () => {
  it('AC3: tệp ghi dấu định dạng và số phiên bản lược đồ', () => {
    const file = JSON.parse(text());
    expect(file.format).toBe(BACKUP_FORMAT);
    expect(file.schemaVersion).toBe(BACKUP_SCHEMA_VERSION);
    expect(file.appVersion).toBe('1.0.0');
  });

  it('không mang gói đã mua và lựa chọn gửi số liệu ra khỏi máy', () => {
    const file = JSON.parse(text());
    expect(file.preferences).not.toHaveProperty(ENTITLEMENTS_KEY);
    expect(file.preferences).not.toHaveProperty(ANALYTICS_CONSENT_KEY);
  });

  it('AC2: sao lưu rồi khôi phục trên bản cài mới thì bản ghi, kho vật tư và mức phí tự sửa khớp hoàn toàn', async () => {
    // Máy gốc: kho thật trên bộ nhớ.
    const sourcePrefs = createPreferenceStore(createMemoryKeyValueStore());
    await sourcePrefs.load();
    Object.entries(original.preferences).forEach(([key, value]) => sourcePrefs.set(key, value));
    const sourceRecords = createRecordStore({ persistence: createMemoryRecordPersistence(original.records), now: () => 0 });
    await sourceRecords.load();
    const backupText = serializeBackup(createBackup({ records: sourceRecords.list(), preferences: sourcePrefs.all() }, { now: 5, appVersion: '1.0.0' }));

    // Máy mới: chưa có gì.
    const targetStorage = createMemoryKeyValueStore();
    const targetPrefs = createPreferenceStore(targetStorage);
    await targetPrefs.load();
    const targetPersistence = createMemoryRecordPersistence();
    const targetRecords = createRecordStore({ persistence: targetPersistence, now: () => 0 });
    await targetRecords.load();

    const parsed = parseBackup(backupText);
    if (!parsed.ok) throw new Error('tệp hợp lệ bị từ chối');
    const next = planRestore({ records: targetRecords.list(), preferences: targetPrefs.all() }, parsed.backup, 'replace');
    targetRecords.replaceAll(next.records);
    targetPrefs.replaceAll(next.preferences);
    await targetRecords.flush();
    await targetPrefs.flush();

    expect(targetRecords.list()).toEqual(sourceRecords.list());
    expect(await targetPersistence.loadAll()).toHaveLength(original.records.length);
    expect(targetRecords.get('r1')?.inputs['fee.commission']).toBe('4,5');
    expect(targetPrefs.get('gia-handmade.materials')).toEqual(library);
    expect(targetPrefs.get('trades')).toEqual(original.preferences.trades);
    // Gói đã mua không đi theo tệp: máy mới khôi phục qua store.
    expect(targetPrefs.get(ENTITLEMENTS_KEY)).toBeUndefined();
    // Bản trên máy cũng đã thay.
    const reloaded = createPreferenceStore(targetStorage);
    await reloaded.load();
    expect(reloaded.get('gia-handmade.materials')).toEqual(library);
  });
});

describe('đọc tệp sao lưu', () => {
  it('AC3: đọc được tệp phiên bản 1 đã phát hành', () => {
    const parsed = parseBackup(JSON.stringify(fixtureV1));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.backup.records.map((r) => r.id)).toEqual(['r1', 'r2']);
    expect(parsed.backup.preferences['gia-handmade.materials']).toHaveLength(1);
  });

  it('AC3: tệp phiên bản cũ được nâng dần qua từng bước lên phiên bản hiện tại', () => {
    const v1 = JSON.stringify({ format: BACKUP_FORMAT, schemaVersion: 1, items: [record('r1', 1)], settings: {} });
    const upgrades = {
      1: (data: Record<string, unknown>) => ({ ...data, schemaVersion: 2, records: data.items, prefs: data.settings }),
      2: (data: Record<string, unknown>) => ({ ...data, schemaVersion: 3, preferences: data.prefs }),
    };
    const parsed = parseBackup(v1, { current: 3, upgrades });
    expect(parsed.ok && parsed.backup.records.map((r) => r.id)).toEqual(['r1']);
    expect(parsed.ok && parsed.backup.schemaVersion).toBe(3);
  });

  it('mọi phiên bản cũ hơn đều có bước nâng cấp', () => {
    for (let version = 1; version <= BACKUP_SCHEMA_VERSION; version++) {
      const file = JSON.stringify({ ...fixtureV1, schemaVersion: version });
      expect(parseBackup(file).ok).toBe(true);
    }
  });

  it.each([
    ['không phải JSON', 'xin chào'],
    ['JSON không phải tệp sao lưu', JSON.stringify({ hello: 1 })],
    ['thiếu danh sách bản ghi', JSON.stringify({ format: BACKUP_FORMAT, schemaVersion: 1, preferences: {} })],
    ['một bản ghi sai', JSON.stringify({ ...fixtureV1, records: [...fixtureV1.records, { id: 'x', name: 1 }] })],
    ['tiền là số lẻ', JSON.stringify({ ...fixtureV1, records: [{ ...fixtureV1.records[0], headline: { value: 1.5, kind: 'profit' } }] })],
    ['mã bản ghi trùng', JSON.stringify({ ...fixtureV1, records: [fixtureV1.records[0], fixtureV1.records[0]] })],
    ['phiên bản không hợp lệ', JSON.stringify({ ...fixtureV1, schemaVersion: 0 })],
    ['tệp cắt cụt', text().slice(0, 40)],
  ])('AC4: %s thì từ chối cả tệp', (_name, content) => {
    expect(parseBackup(content)).toEqual({ ok: false, reason: 'invalid' });
  });

  it('tệp từ bản app mới hơn thì báo riêng', () => {
    expect(parseBackup(JSON.stringify({ ...fixtureV1, schemaVersion: BACKUP_SCHEMA_VERSION + 1 }))).toEqual({ ok: false, reason: 'newer' });
  });

  it('bỏ BOM ở đầu tệp', () => {
    expect(parseBackup(`﻿${text()}`).ok).toBe(true);
  });
});

describe('khôi phục', () => {
  const current: BackupData = {
    records: [record('r1', 30, { name: 'Đã sửa trên máy này' }), record('r9', 5)],
    preferences: {
      trades: { kind: 'skipped' },
      'gia-handmade.materials': [{ id: 'm1', name: 'Sáp trên máy này', packPrice: 1, packSize: 1, packUnit: 'kg' }],
      [ENTITLEMENTS_KEY]: { owned: ['all'] },
    },
  };

  it('gộp: thêm bản ghi mới, bản ghi trùng giữ bản sửa sau cùng, cài đặt đang có giữ nguyên, kho thêm vật tư còn thiếu', () => {
    const next = planRestore(current, original, 'merge');
    const byId = new Map(next.records.map((r) => [r.id, r]));
    expect([...byId.keys()].sort()).toEqual(['r1', 'r2', 'r9']);
    expect(byId.get('r1')?.name).toBe('Đã sửa trên máy này');
    expect(next.preferences.trades).toEqual({ kind: 'skipped' });
    expect(next.preferences['gia-handmade.materials']).toEqual([
      { id: 'm1', name: 'Sáp trên máy này', packPrice: 1, packSize: 1, packUnit: 'kg' },
      library[1],
    ]);
    expect(next.preferences['gia-handmade.settings']).toEqual({ laborRate: 60000 });
    expect(next.preferences[ENTITLEMENTS_KEY]).toEqual({ owned: ['all'] });
  });

  it('gộp: bản ghi trong tệp mới hơn thì thay bản trên máy', () => {
    const next = planRestore(current, { records: [record('r1', 99, { name: 'Bản mới hơn' })], preferences: {} }, 'merge');
    expect(next.records.find((r) => r.id === 'r1')?.name).toBe('Bản mới hơn');
  });

  it('thay thế: dữ liệu trong tệp, chỉ giữ gói đã mua của máy này', () => {
    const next = planRestore(current, original, 'replace');
    expect(next.records.map((r) => r.id)).toEqual(['r1', 'r2']);
    expect(next.preferences.trades).toEqual(original.preferences.trades);
    expect(next.preferences[ENTITLEMENTS_KEY]).toEqual({ owned: ['all'] });
    expect(next.preferences[ANALYTICS_CONSENT_KEY]).toBeUndefined();
  });

  it('AC8: xóa toàn bộ dữ liệu giữ gói đã mua và lựa chọn gửi số liệu', () => {
    expect(planErase(original)).toEqual({
      records: [],
      preferences: { [ENTITLEMENTS_KEY]: { owned: ['seller'] }, [ANALYTICS_CONSENT_KEY]: false },
    });
  });
});

it('tên tệp theo ngày trên máy', () => {
  expect(datedFileName('ven-kheo-sao-luu', 'json', new Date(2026, 11, 9, 23, 0).getTime())).toBe('ven-kheo-sao-luu-2026-12-09.json');
});

describe('hồ sơ người bán (US-15, AC 5)', () => {
  const profile = { name: 'Điện lạnh Minh Tâm', bank: { bin: '970436', accountNumber: '0011001234567', accountName: 'NGUYEN MINH TAM' } };
  const withProfile: BackupData = { ...original, preferences: { ...original.preferences, [SELLER_PROFILE_KEY]: profile } };

  it('tài khoản ngân hàng không ra khỏi máy qua tệp sao lưu', () => {
    const file = serializeBackup(createBackup(withProfile, { now: 5, appVersion: '1.0.0' }));
    expect(JSON.parse(file).preferences).not.toHaveProperty(SELLER_PROFILE_KEY);
    expect(file).not.toContain('0011001234567');
  });

  it('khôi phục giữ hồ sơ trên máy, kể cả khi tệp có hồ sơ khác', () => {
    const backup: BackupData = { ...original, preferences: { ...original.preferences, [SELLER_PROFILE_KEY]: { name: 'Khác' } } };
    expect(planRestore(withProfile, backup, 'replace').preferences[SELLER_PROFILE_KEY]).toEqual(profile);
    expect(planRestore(withProfile, backup, 'merge').preferences[SELLER_PROFILE_KEY]).toEqual(profile);
    expect(planRestore(original, backup, 'merge').preferences).not.toHaveProperty(SELLER_PROFILE_KEY);
  });

  it('xóa toàn bộ dữ liệu thì xóa cả hồ sơ', () => {
    expect(planErase(withProfile).preferences).not.toHaveProperty(SELLER_PROFILE_KEY);
  });
});
