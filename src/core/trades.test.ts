import { createMemoryKeyValueStore } from '@/core/fee-config';
import { createModuleRegistry, tradeHasModules, type ModuleDefinition } from '@/core/module-registry';
import { createPreferenceStore } from '@/core/preferences';
import { TRADES_KEY, createTradeStore, parseTradeSelection, tradeIds } from '@/core/trades';

const modules: ModuleDefinition[] = [
  { id: 'a', title: 'app.name', summary: 'app.name', icon: { ios: 'tag', android: 'sell' }, trades: ['ban-hang'], status: 'available', Screen: () => null },
  { id: 'b', title: 'app.name', summary: 'app.name', icon: { ios: 'tag', android: 'sell' }, trades: ['quan-an'], status: 'coming-soon' },
];

describe('lựa chọn nghề', () => {
  it('chưa có gì trên máy thì chưa chọn (màn Chọn nghề phải hiện)', async () => {
    const store = createTradeStore(createPreferenceStore(createMemoryKeyValueStore()));
    expect(store.get()).toBeNull();
  });

  it('AC7: lựa chọn còn nguyên sau khi tắt và mở lại app', async () => {
    const storage = createMemoryKeyValueStore();
    const first = createPreferenceStore(storage);
    await first.load();
    createTradeStore(first).set({ kind: 'chosen', trades: ['ban-hang', 'quan-an'] });
    await first.flush();

    const reopened = createPreferenceStore(storage);
    await reopened.load();
    expect(createTradeStore(reopened).get()).toEqual({ kind: 'chosen', trades: ['ban-hang', 'quan-an'] });
  });

  it('AC2: bỏ qua cũng được nhớ', async () => {
    const storage = createMemoryKeyValueStore();
    const first = createPreferenceStore(storage);
    createTradeStore(first).set({ kind: 'skipped' });
    await first.flush();
    const reopened = createPreferenceStore(storage);
    await reopened.load();
    expect(createTradeStore(reopened).get()).toEqual({ kind: 'skipped' });
  });

  it('giữ cùng đối tượng khi không đổi, báo người nghe khi đổi', () => {
    const store = createTradeStore(createPreferenceStore(createMemoryKeyValueStore()));
    const listener = jest.fn();
    store.subscribe(listener);
    store.set({ kind: 'chosen', trades: ['tho'] });
    expect(listener).toHaveBeenCalled();
    expect(store.get()).toBe(store.get());
  });

  it('bỏ mã nghề lạ, quy đổi handmade cũ về ban-hang và bỏ dữ liệu hỏng', () => {
    expect(parseTradeSelection({ kind: 'chosen', trades: ['ban-hang', 'la', 3] })).toEqual({ kind: 'chosen', trades: ['ban-hang'] });
    expect(parseTradeSelection({ kind: 'chosen', trades: ['handmade'] })).toEqual({ kind: 'chosen', trades: ['ban-hang'] });
    expect(parseTradeSelection({ kind: 'chosen', trades: ['ban-hang', 'handmade'] })).toEqual({ kind: 'chosen', trades: ['ban-hang'] });
    expect(parseTradeSelection({ kind: 'chosen', trades: ['la'] })).toBeNull();
    expect(parseTradeSelection('skipped')).toBeNull();
    expect(parseTradeSelection(undefined)).toBeNull();
    expect(parseTradeSelection({ kind: 'skipped' })).toEqual({ kind: 'skipped' });
  });

  it('lưu dưới một khóa riêng trong cài đặt', () => {
    const preferences = createPreferenceStore(createMemoryKeyValueStore());
    createTradeStore(preferences).set({ kind: 'skipped' });
    expect(preferences.get(TRADES_KEY)).toEqual({ kind: 'skipped' });
  });

  it('nghề "Sắp có" là nghề chưa có module đang có', () => {
    const registry = createModuleRegistry(modules);
    expect(tradeIds.filter((trade) => tradeHasModules(registry, trade))).toEqual(['ban-hang']);
  });
});
