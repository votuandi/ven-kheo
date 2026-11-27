// Chặn giá trị màu viết cứng. Màu chỉ sống trong design/tokens.json và src/theme.ts;
// mọi nơi khác đọc màu qua useTheme() theo tên vai trò.

// #rgb, #rgba, #rrggbb, #rrggbbaa đứng riêng hoặc sau khoảng trắng, dấu ngoặc, dấu phẩy, dấu hai chấm.
const HEX = /(?:^|[\s(,:])#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})(?![0-9a-z_-])/i;
const FUNCTION = /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\s*\(/i;
// Khóa nhận một màu: color, backgroundColor, tintColor, placeholderTextColor, shadowColor...
const COLOR_KEY = /(?:^c|C)olor$/;
const ALLOWED_KEYWORDS = new Set(['transparent', 'inherit', 'currentcolor']);

function containsColor(text) {
  return HEX.test(text) || FUNCTION.test(text);
}

function keyName(node) {
  if (!node) return undefined;
  if (node.type === 'Identifier' || node.type === 'JSXIdentifier') return node.name;
  if (node.type === 'Literal' && typeof node.value === 'string') return node.value;
  return undefined;
}

function stringValue(node) {
  if (!node) return undefined;
  if (node.type === 'Literal' && typeof node.value === 'string') return node.value;
  if (node.type === 'TemplateLiteral' && node.expressions.length === 0) return node.quasis[0].value.cooked;
  if (node.type === 'JSXExpressionContainer') return stringValue(node.expression);
  return undefined;
}

module.exports = {
  meta: {
    type: 'problem',
    docs: { description: 'Không viết mã màu ngoài src/theme.ts; lấy màu qua useTheme().' },
    schema: [],
    messages: {
      literal: 'Giá trị màu "{{value}}" viết cứng. Lấy màu từ theme (useTheme().colors.<vai trò>).',
    },
  },
  create(context) {
    const reported = new Set();
    function report(node, value) {
      if (reported.has(node)) return;
      reported.add(node);
      context.report({ node, messageId: 'literal', data: { value } });
    }

    function checkColorKey(key, valueNode) {
      const name = keyName(key);
      if (!name || !COLOR_KEY.test(name)) return;
      const value = stringValue(valueNode);
      if (value === undefined || value.trim() === '' || ALLOWED_KEYWORDS.has(value.trim().toLowerCase())) return;
      report(valueNode, value);
    }

    return {
      Literal(node) {
        if (typeof node.value === 'string' && containsColor(node.value)) report(node, node.value);
      },
      TemplateElement(node) {
        const text = node.value.cooked ?? node.value.raw;
        if (containsColor(text)) report(node, text);
      },
      Property(node) {
        checkColorKey(node.key, node.value);
      },
      JSXAttribute(node) {
        checkColorKey(node.name, node.value);
      },
    };
  },
};
