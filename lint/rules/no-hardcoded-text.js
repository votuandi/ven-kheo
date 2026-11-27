// Chặn chuỗi hiển thị viết cứng trong component. Mọi chuỗi người dùng thấy nằm trong
// src/locales/vi.json và đọc qua t() của src/core/i18n.ts.

const LETTER = /\p{L}/u;
// Chữ có dấu (tiếng Việt và các ngôn ngữ Latin khác): tách dấu bằng NFD rồi tìm dấu kết hợp, hoặc đ/Đ.
const DIACRITIC = /[̀-ͯĐđ]/;
// Thuộc tính JSX mà giá trị là chữ hiển thị hoặc được đọc to.
const DISPLAY_ATTRIBUTES = new Set([
  'accessibilityLabel',
  'accessibilityHint',
  'aria-label',
  'alt',
  'label',
  'placeholder',
  'title',
  'subtitle',
  'headerTitle',
  'tabBarLabel',
]);

function hasDiacritic(text) {
  return DIACRITIC.test(text.normalize('NFD'));
}

function isInsideJsxChild(node) {
  return node.parent?.type === 'JSXExpressionContainer' && node.parent.parent?.type !== 'JSXAttribute';
}

module.exports = {
  meta: {
    type: 'problem',
    docs: { description: 'Không viết cứng chuỗi hiển thị trong component; dùng t() và src/locales/vi.json.' },
    schema: [],
    messages: {
      hardcoded: 'Chuỗi hiển thị "{{text}}" viết cứng. Thêm vào src/locales/vi.json và dùng t().',
    },
  },
  create(context) {
    const reported = new Set();
    function report(node, text) {
      if (reported.has(node)) return;
      reported.add(node);
      context.report({ node, messageId: 'hardcoded', data: { text: text.trim().slice(0, 40) } });
    }

    function checkString(node, text) {
      if (hasDiacritic(text) || (isInsideJsxChild(node) && LETTER.test(text))) report(node, text);
    }

    return {
      JSXText(node) {
        if (LETTER.test(node.value)) report(node, node.value);
      },
      Literal(node) {
        if (typeof node.value === 'string') checkString(node, node.value);
      },
      TemplateLiteral(node) {
        const text = node.quasis.map((quasi) => quasi.value.cooked ?? quasi.value.raw).join(' ');
        checkString(node, text);
      },
      JSXAttribute(node) {
        const name = node.name.type === 'JSXIdentifier' ? node.name.name : undefined;
        if (!name || !DISPLAY_ATTRIBUTES.has(name) || !node.value) return;
        const value = node.value.type === 'JSXExpressionContainer' ? node.value.expression : node.value;
        if (value.type === 'Literal' && typeof value.value === 'string' && LETTER.test(value.value)) {
          report(value, value.value);
        } else if (value.type === 'TemplateLiteral') {
          const text = value.quasis.map((quasi) => quasi.value.cooked ?? quasi.value.raw).join(' ');
          if (LETTER.test(text)) report(value, text);
        }
      },
    };
  },
};
