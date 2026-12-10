import {
  createMemoryRecordPersistence,
  createMemoryRecordStore,
  createRecordStore,
  foldSearchText,
  matchesRecordName,
  type RecordDraft,
  type SavedRecord,
} from '@/core/records';

const record = (id: string, savedAt: number, extra: Partial<SavedRecord> = {}): SavedRecord => ({
  id,
  moduleId: 'lai-san',
  name: id,
  createdAt: savedAt,
  savedAt,
  inputs: { price: 150000 },
  headline: { value: 37000, kind: 'profit' },
  ...extra,
});

const draft = (name: string, extra: Partial<RecordDraft> = {}): RecordDraft => ({
  moduleId: 'lai-san',
  name,
  detail: 'TikTok Shop',
  inputs: { price: 150000, cost: 70000, platform: 'tiktok' },
  headline: { value: 37000, kind: 'profit' },
  feeVersion: 3,
  ...extra,
});

function clock(start = 1000) {
  let time = start;
  return { now: () => time, tick: (ms = 1000) => (time += ms) };
}

function ids() {
  let n = 0;
  return () => `id${++n}`;
}

describe('createMemoryRecordStore', () => {
  it('trả bản ghi mới nhất trước, đúng số lượng, và giữ nguyên mảng khi không đổi', () => {
    const store = createMemoryRecordStore([record('a', 1), record('c', 3), record('b', 2), record('d', 4)]);
    expect(store.listRecent(3).map((r) => r.id)).toEqual(['d', 'c', 'b']);
    expect(store.listRecent(3)).toBe(store.listRecent(3));
    expect(store.list()).toBe(store.list());
  });
});

describe('createRecordStore', () => {
  it('AC 1: bản ghi vừa lưu đứng đầu danh sách và báo người nghe', () => {
    const time = clock();
    const store = createRecordStore({ persistence: createMemoryRecordPersistence([record('old', 500)]), now: time.now, newId: ids() });
    const listener = jest.fn();
    store.subscribe(listener);
    const saved = store.create(draft('Áo thun cổ tròn'));
    expect(listener).toHaveBeenCalledTimes(1);
    expect(store.list()[0]).toBe(saved);
    expect(store.listRecent(3)[0]?.name).toBe('Áo thun cổ tròn');
    // Lưu đủ số đã nhập, mã module, sàn, phiên bản bảng phí và thời điểm sửa cuối.
    expect(saved).toMatchObject({
      id: 'id1',
      moduleId: 'lai-san',
      detail: 'TikTok Shop',
      inputs: { price: 150000, cost: 70000, platform: 'tiktok' },
      feeVersion: 3,
      createdAt: 1000,
      savedAt: 1000,
    });
  });

  it('AC 4: lưu đè giữ mã và thời điểm tạo, đổi số và đưa lên đầu', () => {
    const time = clock();
    const store = createRecordStore({ persistence: createMemoryRecordPersistence(), now: time.now, newId: ids() });
    const first = store.create(draft('A'));
    time.tick();
    store.create(draft('B'));
    time.tick();
    const updated = store.update(first.id, draft('A mới', { inputs: { price: 160000 } }));
    expect(updated).toMatchObject({ id: first.id, name: 'A mới', createdAt: 1000, savedAt: 3000, inputs: { price: 160000 } });
    expect(store.list().map((r) => r.name)).toEqual(['A mới', 'B']);
  });

  it('đổi tên, nhân bản và xóa rồi hoàn tác', () => {
    const time = clock();
    const store = createRecordStore({ persistence: createMemoryRecordPersistence(), now: time.now, newId: ids() });
    const saved = store.create(draft('Áo'));
    time.tick();
    store.rename(saved.id, '  Áo thun  ');
    expect(store.get(saved.id)?.name).toBe('Áo thun');
    time.tick();
    const copy = store.duplicate(saved.id, 'Áo thun (bản sao)');
    expect(copy).toMatchObject({ id: 'id2', name: 'Áo thun (bản sao)', inputs: saved.inputs, feeVersion: 3 });
    expect(store.list().map((r) => r.id)).toEqual(['id2', 'id1']);

    const removed = store.remove(saved.id);
    expect(store.get(saved.id)).toBeUndefined();
    expect(store.list().map((r) => r.id)).toEqual(['id2']);
    store.restore(removed!);
    expect(store.list().map((r) => r.id)).toEqual(['id2', 'id1']);
  });

  it('AC 9: ghi xuống bộ lưu trên máy và đọc lại ở lần mở sau', async () => {
    const persistence = createMemoryRecordPersistence();
    const time = clock();
    const store = createRecordStore({ persistence, now: time.now, newId: ids() });
    const a = store.create(draft('A'));
    time.tick();
    const b = store.create(draft('B'));
    store.rename(b.id, 'B2');
    store.remove(a.id);
    await store.flush();

    const reopened = createRecordStore({ persistence, now: time.now, newId: ids() });
    expect(reopened.list()).toEqual([]);
    const listener = jest.fn();
    reopened.subscribe(listener);
    await reopened.load();
    expect(listener).toHaveBeenCalled();
    expect(reopened.list().map((r) => r.name)).toEqual(['B2']);
  });

  it('lỗi ghi không làm mất bản ghi đang có trong phiên', async () => {
    const persistence = createMemoryRecordPersistence();
    persistence.put = jest.fn(() => Promise.reject(new Error('disk')));
    const store = createRecordStore({ persistence, now: () => 1, newId: ids() });
    store.create(draft('A'));
    await store.flush();
    expect(store.list()).toHaveLength(1);
  });
});

describe('tìm theo tên', () => {
  it('AC 6: không phân biệt hoa thường và dấu tiếng Việt', () => {
    expect(matchesRecordName('Áo thun cổ tròn', 'ao thun')).toBe(true);
    expect(matchesRecordName('Áo thun cổ tròn', 'ÁO')).toBe(true);
    expect(matchesRecordName('Đèn ngủ gỗ', 'den ngu')).toBe(true);
    expect(matchesRecordName('Quần short kaki', 'áo')).toBe(false);
    expect(matchesRecordName('Quần short', '  ')).toBe(true);
    expect(foldSearchText('Ẩm Ướt Ỹ Đ')).toBe('am uot y d');
  });
});

describe('thay toàn bộ danh sách (US-12)', () => {
  it('thay bản ghi trong bộ nhớ và trên máy, kể cả bản ghi chưa kịp nạp', async () => {
    const persistence = createMemoryRecordPersistence([record('a', 1), record('b', 2)]);
    const store = createRecordStore({ persistence, now: () => 0 });
    store.replaceAll([record('c', 3)]);
    await store.load();
    await store.flush();
    expect(store.list().map((r) => r.id)).toEqual(['c']);
    expect((await persistence.loadAll()).map((r) => r.id)).toEqual(['c']);
  });
});
