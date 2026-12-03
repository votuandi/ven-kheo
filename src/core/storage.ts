// Lưu trữ trên máy bằng SQLite, nguồn dữ liệu lưu duy nhất của app. Lược đồ có số phiên bản
// (`PRAGMA user_version`) và bước nâng cấp; US-08 thêm bảng bản ghi bằng một bước nâng cấp mới.
import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

import type { KeyValueStore } from '@/core/fee-config';

const DATABASE_NAME = 'venkheo.db';

/** Bước nâng cấp theo thứ tự; phần tử thứ i đưa lược đồ từ phiên bản i lên i + 1. */
const MIGRATIONS: readonly string[] = [
  // 1: cài đặt và trạng thái nhỏ dạng khóa–giá trị (bảng phí tải về, mốc kiểm gần nhất).
  'CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);',
];

async function migrate(db: SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const from = row?.user_version ?? 0;
  for (let version = from; version < MIGRATIONS.length; version++) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(MIGRATIONS[version] ?? '');
      await db.execAsync(`PRAGMA user_version = ${version + 1}`);
    });
  }
}

let opening: Promise<SQLiteDatabase> | null = null;

/** Mở cơ sở dữ liệu của app một lần và nâng cấp lược đồ. */
export function openAppDatabase(): Promise<SQLiteDatabase> {
  opening ??= openDatabaseAsync(DATABASE_NAME).then(async (db) => {
    await migrate(db);
    return db;
  });
  return opening;
}

/** Bảng `settings` dưới dạng khóa–giá trị. */
export function createSqliteKeyValueStore(open: () => Promise<SQLiteDatabase> = openAppDatabase): KeyValueStore {
  return {
    async get(key) {
      const db = await open();
      const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', key);
      return row?.value ?? null;
    },
    async set(key, value) {
      const db = await open();
      await db.runAsync('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', key, value);
    },
  };
}
