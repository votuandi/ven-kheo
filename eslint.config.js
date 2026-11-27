// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

const venkheo = require('./lint/venkheo-plugin');

const testFiles = ['**/*.test.{js,jsx,ts,tsx}', '**/__tests__/**'];

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'android/*', 'ios/*', '.expo/*', 'design/*', 'docs/*', 'spec/*', 'scripts/*', '.agents/*', '.claude/*', '.codex/*'],
  },
  // Luật của dự án: docs/agents/rules.md, mục "Chất lượng mã". Test ở lint/rules.test.js.
  {
    files: ['src/**/*.{js,jsx,ts,tsx}'],
    plugins: { venkheo },
    rules: {
      'venkheo/no-touchable-opacity': 'error',
      'venkheo/no-cross-module-import': 'error',
    },
  },
  {
    // Màu chỉ sống trong design/tokens.json và src/theme.ts. Test được so giá trị màu thật.
    files: ['src/**/*.{js,jsx,ts,tsx}', 'app.config.ts'],
    ignores: ['src/theme.ts', ...testFiles],
    plugins: { venkheo },
    rules: { 'venkheo/no-color-literal': 'error' },
  },
  {
    // Chuỗi hiển thị trong component nằm ở src/locales; test được tìm theo chữ người dùng thấy.
    files: ['src/**/*.{jsx,tsx}'],
    ignores: testFiles,
    plugins: { venkheo },
    rules: { 'venkheo/no-hardcoded-text': 'error' },
  },
]);
