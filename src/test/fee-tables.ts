// Bảng phí giả cho test: bản đóng gói với một mức phí đổi, như một phiên bản mới tải về.
import type { FeeChange } from '@/core/fee-config';
import { bundledFeeTable, type FeeTable } from '@/core/fee-table';

type Change = { platform: string; code: string; rate: number; effectiveFrom: string };

export function bumpedFeeTable(change: Change, version = bundledFeeTable.version + 1, updatedAt = '2026-09-01'): FeeTable {
  const platforms = bundledFeeTable.platforms.map((platform) =>
    platform.id !== change.platform
      ? platform
      : {
          ...platform,
          fees: platform.fees.map((fee) =>
            fee.code === change.code && fee.type === 'percent' ? { ...fee, rate: change.rate, effectiveFrom: change.effectiveFrom } : fee,
          ),
        },
  );
  const [first, ...rest] = platforms;
  if (!first) throw new Error('bảng phí rỗng');
  return { ...bundledFeeTable, version, updatedAt, platforms: [first, ...rest] };
}

/** Thay đổi "Hoa hồng nền tảng TikTok Shop 4% → 5% từ 01/09/2026". */
export function tiktokCommissionChange(): { table: FeeTable; change: FeeChange } {
  const table = bumpedFeeTable({ platform: 'tiktok', code: 'commission', rate: 0.05, effectiveFrom: '2026-09-01' });
  const before = bundledFeeTable.platforms.find((p) => p.id === 'tiktok')?.fees.find((f) => f.code === 'commission');
  const after = table.platforms.find((p) => p.id === 'tiktok')?.fees.find((f) => f.code === 'commission');
  if (!before || !after) throw new Error('thiếu phí hoa hồng TikTok Shop');
  return {
    table,
    change: { version: table.version, platformId: 'tiktok', platformName: 'TikTok Shop', code: 'commission', name: after.name, effectiveFrom: '2026-09-01', before, after },
  };
}
