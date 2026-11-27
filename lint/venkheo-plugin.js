// Luật lint riêng của Vén Khéo (docs/agents/rules.md, mục "Chất lượng mã").
// Phạm vi tệp của từng luật đặt trong eslint.config.js; test ở lint/rules.test.js.
module.exports = {
  meta: { name: 'venkheo' },
  rules: {
    'no-color-literal': require('./rules/no-color-literal'),
    'no-touchable-opacity': require('./rules/no-touchable-opacity'),
    'no-hardcoded-text': require('./rules/no-hardcoded-text'),
    'no-cross-module-import': require('./rules/no-cross-module-import'),
  },
};
