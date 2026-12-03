import { createMemoryRecordStore, type SavedRecord } from '@/core/records';

const record = (id: string, savedAt: number): SavedRecord => ({
  id,
  moduleId: 'lai-san',
  name: id,
  savedAt,
  inputs: { giaBan: 150000 },
  headline: { value: 37000, kind: 'profit' },
});

describe('createMemoryRecordStore', () => {
  it('trả bản ghi mới nhất trước, đúng số lượng, và giữ nguyên mảng khi không đổi', () => {
    const store = createMemoryRecordStore([record('a', 1), record('c', 3), record('b', 2), record('d', 4)]);
    expect(store.listRecent(3).map((r) => r.id)).toEqual(['d', 'c', 'b']);
    expect(store.listRecent(3)).toBe(store.listRecent(3));
  });

  it('báo người nghe khi lưu bản ghi mới', () => {
    const store = createMemoryRecordStore();
    const listener = jest.fn();
    const unsubscribe = store.subscribe(listener);
    store.save(record('a', 1));
    expect(listener).toHaveBeenCalledTimes(1);
    expect(store.get('a')?.inputs).toEqual({ giaBan: 150000 });
    unsubscribe();
    store.save(record('b', 2));
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
