import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { ModulePlaceholder } from '@/components/module-placeholder';
import type { ModuleDefinition } from '@/core/module-registry';
import type { SavedRecord } from '@/core/records';
import { moduleRegistry } from '@/modules';
import { modulesWithComingSoon } from '@/test/modules';
import { ModuleScreen } from '@/screens/module';
import { makeServices } from '@/test/services';

const mockScreenOptions = jest.fn();
jest.mock('expo-router', () => ({
  Stack: { Screen: ({ options }: { options: unknown }) => (mockScreenOptions(options), null) },
}));

const record: SavedRecord = {
  id: 'r1',
  moduleId: 'gia-handmade',
  name: 'Áo thun cổ tròn',
  createdAt: 0, savedAt: 1,
  inputs: { giaBan: 150000, giaVon: 80000, san: 'tiktok' },
  headline: { value: 37000, kind: 'profit' },
};

describe('Màn module', () => {
  it('AC3: mở màn tính của module theo mã, tiêu đề là tên module', async () => {
    const Screen = ({ recordId }: { recordId?: string }) => <Text>{`Màn giả ${recordId ?? 'mới'}`}</Text>;
    const fake: ModuleDefinition = { ...moduleRegistry.get('quang-cao')!, id: 'gia', status: 'available', Screen };
    const { wrapper } = makeServices({ modules: [fake] });
    await render(<ModuleScreen id="gia" />, { wrapper });
    expect(screen.getByText('Màn giả mới')).toBeOnTheScreen();
    expect(mockScreenOptions).toHaveBeenLastCalledWith({ title: 'Quảng cáo' });
  });

  it('AC6: mở lại bản ghi với đầy đủ số đã nhập', async () => {
    // Mọi module bản 1.0 đã có màn tính thật; màn giữ chỗ hiện số đã lưu của bản ghi.
    const placeholder: ModuleDefinition = { ...moduleRegistry.get('gia-handmade')!, status: 'available', Screen: ModulePlaceholder };
    const { wrapper } = makeServices({ modules: [placeholder], records: [record] });
    await render(<ModuleScreen id="gia-handmade" recordId="r1" />, { wrapper });
    expect(screen.getByText('Áo thun cổ tròn')).toBeOnTheScreen();
    expect(screen.getByTestId('record-input-giaBan')).toHaveTextContent('150.000');
    expect(screen.getByTestId('record-input-giaVon')).toHaveTextContent('80.000');
    expect(screen.getByTestId('record-input-san')).toHaveTextContent('tiktok');
  });

  it('mã module lạ hoặc module sắp có thì báo không tìm thấy', async () => {
    const { wrapper } = makeServices({ modules: modulesWithComingSoon });
    await render(<ModuleScreen id="nhap-hang" />, { wrapper });
    expect(screen.getByText('Không tìm thấy phép tính này.')).toBeOnTheScreen();
  });
});
