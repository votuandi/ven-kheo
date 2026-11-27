/**
 * @jest-environment node
 */
// Mỗi luật lint của dự án chạy qua đúng cấu hình eslint.config.js, nên test chứng minh cả luật
// lẫn phạm vi tệp áp dụng (src/theme.ts được phép chứa màu, tệp test được bỏ qua...).
const path = require('node:path');
const { Linter } = require('eslint');

const config = require('../eslint.config.js');

const root = path.resolve(__dirname, '..');
const linter = new Linter({ cwd: root, configType: 'flat' });

/** Mã luật của dự án bị báo khi lint `code` như thể nó nằm ở `file`. */
function projectErrors(file, code) {
  const messages = linter.verify(code, config, { filename: path.join(root, file) });
  const fatal = messages.filter((m) => m.fatal);
  if (fatal.length > 0) throw new Error(fatal.map((m) => m.message).join('\n'));
  return messages.filter((m) => m.ruleId?.startsWith('venkheo/')).map((m) => m.ruleId);
}

const component = 'src/components/sample.tsx';

describe('venkheo/no-color-literal', () => {
  it.each([
    ["const a = '#fff';", 'hex 3 chữ số'],
    ["const a = '#0487D9';", 'hex 6 chữ số'],
    ["const a = '#0487D9CC';", 'hex 8 chữ số'],
    ["const a = 'rgba(4,135,217,0.25)';", 'rgba'],
    ["const a = 'rgb(0, 0, 0)';", 'rgb'],
    ["const a = 'hsl(200 50% 50%)';", 'hsl'],
    ["const a = '0 8px 32px rgba(4,135,217,0.25)';", 'màu nằm trong chuỗi bóng đổ'],
    ['const a = `1px solid #ffffff`;', 'template literal'],
    ["const s = { color: 'white' };", 'tên màu ở thuộc tính màu'],
    ["const s = { backgroundColor: 'red' };", 'tên màu ở backgroundColor'],
    ["const x = <Text style={{ borderColor: 'black' }} />;", 'tên màu trong style nội tuyến'],
    ["const x = <TextInput placeholderTextColor=\"gray\" />;", 'tên màu ở thuộc tính JSX'],
  ])('bắt %s (%s)', (code) => {
    expect(projectErrors(component, code)).toEqual(['venkheo/no-color-literal']);
  });

  it('bắt cả ở app.config.ts và tệp .ts ngoài component', () => {
    expect(projectErrors('app.config.ts', "export default { splash: { backgroundColor: '#ffffff' } };")).toEqual([
      'venkheo/no-color-literal',
    ]);
    expect(projectErrors('src/core/sample.ts', "export const c = '#123456';")).toEqual(['venkheo/no-color-literal']);
  });

  it.each([
    "const s = { color: theme.colors.text };",
    "const s = { backgroundColor: 'transparent' };",
    "const id = 'order#12';",
    "const label = 'order #12 saved';",
    "const route = '/modules/lai-san#ket-qua';",
    "const s = { colorScheme: 'light' };",
    "const x = <View style={{ borderColor: tokens.color.border }} />;",
  ])('không báo nhầm: %s', (code) => {
    expect(projectErrors(component, code)).toEqual([]);
  });

  it('src/theme.ts và tệp test được phép chứa giá trị màu', () => {
    expect(projectErrors('src/theme.ts', "const raised = '0 8px 32px rgba(4,135,217,0.25)';")).toEqual([]);
    expect(projectErrors('src/theme.test.tsx', "expect(x).toBe('rgba(255,255,255,0.90)');")).toEqual([]);
  });
});

describe('venkheo/no-touchable-opacity', () => {
  it.each([
    "import { TouchableOpacity } from 'react-native';",
    "import { TouchableOpacity as Tap } from 'react-native-gesture-handler';",
    "import * as RN from 'react-native'; const x = <RN.TouchableOpacity />;",
    "const RN = require('react-native'); const T = RN.TouchableOpacity;",
    "const { TouchableOpacity } = require('react-native');",
  ])('bắt: %s', (code) => {
    expect(projectErrors(component, code)).toContain('venkheo/no-touchable-opacity');
  });

  it('không báo Pressable', () => {
    expect(
      projectErrors(component, "import { Pressable } from 'react-native'; const x = <Pressable onPress={go} />;"),
    ).toEqual([]);
  });
});

describe('venkheo/no-hardcoded-text', () => {
  it.each([
    ['const x = <Text>Lãi sàn</Text>;', 'chữ trong JSX'],
    ['const x = <Text>Save</Text>;', 'chữ không dấu trong JSX'],
    ["const x = <Text>{'Tính lãi'}</Text>;", 'chuỗi trong biểu thức JSX'],
    ["const label = 'Giá bán';", 'chuỗi tiếng Việt có dấu'],
    ['const label = `Phí ${n}`;', 'template literal có dấu'],
    ['const x = <TextInput placeholder="Nhap gia" />;', 'thuộc tính hiển thị'],
    ['const x = <Button title="Save" />;', 'title viết cứng'],
    ['const x = <View accessibilityLabel="Close" />;', 'nhãn trợ năng viết cứng'],
  ])('bắt %s (%s)', (code) => {
    expect(projectErrors(component, code)).toContain('venkheo/no-hardcoded-text');
  });

  it('bắt cả ở màn hình và route', () => {
    expect(projectErrors('src/screens/home/index.tsx', 'const x = <Text>Vén Khéo</Text>;')).toEqual([
      'venkheo/no-hardcoded-text',
    ]);
    expect(projectErrors('src/modules/lai-san/screen.tsx', 'const x = <Text>Lãi</Text>;')).toEqual([
      'venkheo/no-hardcoded-text',
    ]);
  });

  it.each([
    "const x = <Text>{t('app.name')}</Text>;",
    'const x = <Text>{formatMoney(amount)}</Text>;',
    'const x = <Text>{count} · {total}</Text>;',
    'const x = <Text>{" "}</Text>;',
    'const x = <Text testID="app-title" accessibilityRole="header" />;',
    "const x = <TextInput keyboardType=\"number-pad\" returnKeyType=\"next\" />;",
    "const x = <Button title={t('common.save')} />;",
    "const s = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center' } });",
    "// Màn chờ của Sprint 0. Trang chủ thật là US-02.\nconst a = 1;",
    "/** Một dòng nhập tiền: nhãn bên trái */\nexport function Row() { return null; }",
  ])('không báo nhầm: %s', (code) => {
    expect(projectErrors(component, code)).toEqual([]);
  });

  it('không áp dụng cho tệp test và mã không phải component', () => {
    expect(projectErrors('src/components/sample.test.tsx', "expect(screen.getByText('Lãi sàn')).toBeOnTheScreen();")).toEqual([]);
    expect(projectErrors('src/core/money.ts', "export const unit = 'đ';")).toEqual([]);
  });
});

describe('venkheo/no-cross-module-import', () => {
  const file = 'src/modules/lai-san/screen.tsx';

  it.each([
    "import { tinh } from '@/modules/khuyen-mai/calc';",
    "import { tinh } from '@/modules/khuyen-mai';",
    "import { tinh } from '../khuyen-mai/calc';",
    "export { tinh } from '../khuyen-mai';",
    "export * from '../../modules/khuyen-mai/calc';",
    "const m = import('@/modules/khuyen-mai');",
    "const m = require('../khuyen-mai/calc');",
    "import type { Input } from 'src/modules/khuyen-mai/schema';",
  ])('bắt: %s', (code) => {
    expect(projectErrors(file, code)).toEqual(['venkheo/no-cross-module-import']);
  });

  it('bắt ở mọi tệp trong module, kể cả tệp lồng sâu và test', () => {
    expect(projectErrors('src/modules/lai-san/parts/row.ts', "import x from '../../gia-handmade/calc';")).toEqual([
      'venkheo/no-cross-module-import',
    ]);
    expect(projectErrors('src/modules/lai-san/calc.test.ts', "import x from '@/modules/gia-handmade/calc';")).toEqual([
      'venkheo/no-cross-module-import',
    ]);
  });

  it.each([
    "import { tinh } from './calc';",
    "import { Row } from './parts/row';",
    "import { tinh } from '@/modules/lai-san/calc';",
    "import { tinh } from '../lai-san/calc';",
    "import { formatMoney } from '@/core/money';",
    "import { GlassCard } from '../../components/glass-card';",
    "import { Pressable } from 'react-native';",
  ])('không báo nhầm trong cùng module hoặc mã dùng chung: %s', (code) => {
    expect(projectErrors(file, code)).toEqual([]);
  });

  it('mã ngoài module (sổ module, route) được import module', () => {
    expect(projectErrors('src/core/registry.ts', "import laiSan from '@/modules/lai-san';")).toEqual([]);
    expect(projectErrors('src/app/lai-san.tsx', "import { Screen } from '../modules/lai-san/screen';")).toEqual([]);
  });
});
