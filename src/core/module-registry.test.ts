import { bundledFeeTable } from '@/core/fee-table';
import { createModuleRegistry, currentHeadline, homeSections, type ModuleDefinition } from '@/core/module-registry';

const Screen = () => null;
const icon = { ios: 'tag', android: 'sell' } as const;

function available(id: string, trades: ModuleDefinition['trades']): ModuleDefinition {
  return { id, title: 'app.name', summary: 'app.name', icon, trades, status: 'available', Screen };
}
function comingSoon(id: string, trades: ModuleDefinition['trades']): ModuleDefinition {
  return { id, title: 'app.name', summary: 'app.name', icon, trades, status: 'coming-soon' };
}

const registry = createModuleRegistry([
  available('lai-san', ['ban-hang', 'handmade']),
  available('quang-cao', ['ban-hang']),
  available('gia-handmade', ['handmade']),
  comingSoon('gia-von-mon', ['quan-an']),
]);
const ids = (list: readonly ModuleDefinition[]) => list.map((m) => m.id);

describe('homeSections', () => {
  it('AC1: "Của bạn" chỉ gồm module đang có của nghề đã chọn', () => {
    const { yours, explore } = homeSections(registry, { kind: 'chosen', trades: ['handmade'] });
    expect(ids(yours)).toEqual(['lai-san', 'gia-handmade']);
    expect(ids(explore)).toEqual(['quang-cao', 'gia-von-mon']);
  });

  it('AC1: module sắp có của nghề đã chọn không vào "Của bạn"', () => {
    const { yours, explore } = homeSections(registry, { kind: 'chosen', trades: ['ban-hang', 'quan-an'] });
    expect(ids(yours)).toEqual(['lai-san', 'quang-cao']);
    expect(ids(explore)).toEqual(['gia-handmade', 'gia-von-mon']);
  });

  it('AC2: bỏ qua chọn nghề thì "Của bạn" có mọi module đang có, "Khám phá" chỉ còn module sắp có', () => {
    const { yours, explore } = homeSections(registry, { kind: 'skipped' });
    expect(ids(yours)).toEqual(['lai-san', 'quang-cao', 'gia-handmade']);
    expect(ids(explore)).toEqual(['gia-von-mon']);
  });

  it('chỉ chọn nghề chưa có module thì hiện mọi module đang có', () => {
    const { yours, explore } = homeSections(registry, { kind: 'chosen', trades: ['quan-an'] });
    expect(ids(yours)).toEqual(['lai-san', 'quang-cao', 'gia-handmade']);
    expect(ids(explore)).toEqual(['gia-von-mon']);
  });

  it('bất biến: mọi module xuất hiện đúng một lần trên Trang chủ', () => {
    for (const trades of [[], ['ban-hang'], ['handmade'], ['quan-an'], ['tho', 'lam-ca']] as const) {
      const { yours, explore } = homeSections(registry, { kind: 'chosen', trades });
      expect([...ids(yours), ...ids(explore)].sort()).toEqual(ids(registry.all).sort());
    }
  });
});

describe('createModuleRegistry', () => {
  it('tra module theo mã', () => {
    expect(registry.get('quang-cao')?.id).toBe('quang-cao');
    expect(registry.get('khong-co')).toBeUndefined();
  });

  it('từ chối mã trùng, mã sai dạng và module không có nghề', () => {
    expect(() => createModuleRegistry([available('a', ['tho']), available('a', ['tho'])])).toThrow('trùng');
    expect(() => createModuleRegistry([available('Lai San', ['tho'])])).toThrow('không hợp lệ');
    expect(() => createModuleRegistry([available('a', [])])).toThrow('nghề');
  });
});

describe('currentHeadline (US-08)', () => {
  const summarizeRecord = jest.fn(() => ({ value: 1, kind: 'profit' as const }));
  const registry = createModuleRegistry([
    { id: 'lai-san', title: 'modules.lai-san.title', summary: 'modules.lai-san.summary', icon, trades: ['ban-hang'], status: 'available', Screen, summarizeRecord },
  ]);
  const record = { id: 'r', moduleId: 'lai-san', name: 'A', createdAt: 0, savedAt: 0, inputs: {}, headline: { value: 37000, kind: 'profit' as const } };

  it('bảng phí chưa đổi thì dùng con số lúc lưu; đã đổi thì module tính lại', () => {
    expect(currentHeadline({ ...record, feeVersion: bundledFeeTable.version }, registry, bundledFeeTable).value).toBe(37000);
    expect(currentHeadline(record, registry, bundledFeeTable).value).toBe(37000);
    expect(summarizeRecord).not.toHaveBeenCalled();
    expect(currentHeadline({ ...record, feeVersion: bundledFeeTable.version - 1 }, registry, bundledFeeTable).value).toBe(1);
  });
});
