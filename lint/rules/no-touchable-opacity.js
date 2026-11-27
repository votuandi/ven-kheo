// Chặn TouchableOpacity: vùng chạm dùng Pressable với phản hồi theo nền tảng.
const NAME = 'TouchableOpacity';

function propertyName(node) {
  if (!node) return undefined;
  if (node.type === 'Identifier' || node.type === 'JSXIdentifier') return node.name;
  if (node.type === 'Literal') return node.value;
  return undefined;
}

module.exports = {
  meta: {
    type: 'problem',
    docs: { description: 'Không dùng TouchableOpacity; dùng Pressable.' },
    schema: [],
    messages: { banned: 'Không dùng TouchableOpacity. Dùng Pressable với phản hồi theo nền tảng.' },
  },
  create(context) {
    const report = (node) => context.report({ node, messageId: 'banned' });
    return {
      ImportSpecifier(node) {
        if (propertyName(node.imported) === NAME) report(node);
      },
      ExportSpecifier(node) {
        if (propertyName(node.local) === NAME) report(node);
      },
      MemberExpression(node) {
        if (propertyName(node.property) === NAME) report(node);
      },
      JSXMemberExpression(node) {
        if (propertyName(node.property) === NAME) report(node);
      },
      'ObjectPattern > Property'(node) {
        if (propertyName(node.key) === NAME) report(node);
      },
    };
  },
};
