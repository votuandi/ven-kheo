import { createMemoryKeyValueStore } from '@/core/fee-config';
import { createPreferenceStore, PREFERENCES_KEY } from '@/core/preferences';

describe('createPreferenceStore', () => {
  it('nạp giá trị đã lưu và ghi lại khi đổi', async () => {
    const storage = createMemoryKeyValueStore({ [PREFERENCES_KEY]: JSON.stringify({ a: 1 }) });
    const store = createPreferenceStore(storage);
    await store.load();
    expect(store.get('a')).toBe(1);
    store.set('b', { x: [1, 2] });
    await store.flush();
    expect(JSON.parse((await storage.get(PREFERENCES_KEY))!)).toEqual({ a: 1, b: { x: [1, 2] } });
  });

  it('đặt trước khi nạp xong thì không đè mất cài đặt cũ', async () => {
    const storage = createMemoryKeyValueStore({ [PREFERENCES_KEY]: JSON.stringify({ a: 1, b: 1 }) });
    const store = createPreferenceStore(storage);
    store.set('b', 2);
    await store.flush();
    expect(store.get('a')).toBe(1);
    expect(store.get('b')).toBe(2);
    expect(JSON.parse((await storage.get(PREFERENCES_KEY))!)).toEqual({ a: 1, b: 2 });
  });

  it('dữ liệu hỏng thì bắt đầu trống', async () => {
    const store = createPreferenceStore(createMemoryKeyValueStore({ [PREFERENCES_KEY]: '{oops' }));
    await store.load();
    expect(store.get('a')).toBeUndefined();
  });

  it('báo người nghe khi đổi', () => {
    const store = createPreferenceStore(createMemoryKeyValueStore());
    const listener = jest.fn();
    const off = store.subscribe(listener);
    store.set('a', 1);
    off();
    store.set('a', 2);
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe('thay toàn bộ cài đặt (US-12)', () => {
  it('thay trong bộ nhớ và trên máy, không trộn lại cài đặt cũ', async () => {
    const storage = createMemoryKeyValueStore();
    const first = createPreferenceStore(storage);
    first.set('old', 1);
    await first.flush();
    const store = createPreferenceStore(storage);
    await store.load();
    store.replaceAll({ fresh: true });
    expect(store.all()).toEqual({ fresh: true });
    await store.flush();
    const reloaded = createPreferenceStore(storage);
    await reloaded.load();
    expect(reloaded.all()).toEqual({ fresh: true });
  });
});
