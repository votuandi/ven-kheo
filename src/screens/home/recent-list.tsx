import { GlassCard } from '@/components/glass-card';
import { RecordRow } from '@/components/record-row';
import type { FeeTable } from '@/core/fee-table';
import { t } from '@/core/i18n';
import { currentHeadline, type ModuleRegistry } from '@/core/module-registry';
import type { SavedRecord } from '@/core/records';

type Props = {
  records: readonly SavedRecord[];
  modules: ModuleRegistry;
  /** Bảng phí hiện hành: con số chính tính lại khi bảng phí đã đổi từ lúc lưu (US-08). */
  fees: FeeTable;
  onOpen: (record: SavedRecord) => void;
};

/** Danh sách "Gần đây": tên bản ghi, module và con số kết quả chính. */
export function RecentList({ records, modules, fees, onOpen }: Props) {
  return (
    <GlassCard separated style={{ paddingHorizontal: 0, overflow: 'hidden' }} testID="recent-list">
      {records.map((record) => {
        const module = modules.get(record.moduleId);
        const moduleTitle = module ? t(module.title) : '';
        const subtitle = record.detail ? t('home.recentSubtitle', { module: moduleTitle, detail: record.detail }) : moduleTitle;
        return (
          <RecordRow
            key={record.id}
            testID={`recent-${record.id}`}
            name={record.name}
            subtitle={subtitle}
            headline={currentHeadline(record, modules, fees)}
            onPress={() => onOpen(record)}
          />
        );
      })}
    </GlassCard>
  );
}
