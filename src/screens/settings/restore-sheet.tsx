import { Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Sheet } from '@/components/sheet';
import type { BackupFile } from '@/core/backup';
import { t } from '@/core/i18n';
import { useTheme } from '@/theme';

type Props = {
  /** Tệp đã đọc và kiểm xong; `null` thì tấm đóng. */
  backup: BackupFile | null;
  onClose: () => void;
  onMerge: (backup: BackupFile) => void;
  /** "Thay thế" chưa ghi đè ngay: màn Cài đặt hỏi xác nhận lần hai (AC 5). */
  onReplace: (backup: BackupFile) => void;
};

/** Chọn cách khôi phục tệp sao lưu: gộp với dữ liệu hiện có hoặc thay thế. */
export function RestoreSheet({ backup, onClose, onMerge, onReplace }: Props) {
  const theme = useTheme();
  return (
    <Sheet
      visible={backup !== null}
      onClose={onClose}
      title={t('settings.restoreFlow.chooseTitle', { count: backup?.records.length ?? 0 })}
      testID="restore-sheet"
    >
      {backup ? (
        <View style={{ gap: theme.space.md }}>
          <Text style={[theme.type.body, { color: theme.colors.textSecondary }]}>{t('settings.restoreFlow.chooseMessage')}</Text>
          <Button testID="restore-merge" label={t('settings.restoreFlow.merge')} onPress={() => onMerge(backup)} />
          <Button testID="restore-replace" variant="outline" label={t('settings.restoreFlow.replace')} onPress={() => onReplace(backup)} />
        </View>
      ) : null}
    </Sheet>
  );
}
