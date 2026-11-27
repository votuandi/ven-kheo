// Module tính toán không import lẫn nhau (docs/agents/rules.md). Chuyển dữ liệu giữa module
// qua tham số điều hướng có kiểu; mã dùng chung đặt ở src/core hoặc src/components.
const path = require('node:path');

const MODULES_SEGMENT = `${path.sep}src${path.sep}modules${path.sep}`;
// Bí danh trong tsconfig.json: "@/*" → "./src/*". Cũng chấp nhận đường dẫn tính từ gốc repo.
const ALIASES = [
  { prefix: '@/', target: 'src/' },
  { prefix: 'src/', target: 'src/' },
];

/** Gốc repo và tên module chứa tệp, hoặc undefined nếu tệp không nằm trong src/modules/<ma>/. */
function moduleOf(file) {
  const normalized = path.normalize(file);
  const at = normalized.lastIndexOf(MODULES_SEGMENT);
  if (at < 0) return undefined;
  const rest = normalized.slice(at + MODULES_SEGMENT.length).split(path.sep);
  // Tệp nằm thẳng trong src/modules (ví dụ index.ts) không thuộc module nào.
  if (rest.length < 2 || !rest[0]) return undefined;
  return { root: normalized.slice(0, at), name: rest[0] };
}

function targetModule(specifier, file, root) {
  let resolved;
  if (specifier.startsWith('.')) {
    resolved = path.resolve(path.dirname(file), specifier);
  } else {
    const alias = ALIASES.find(({ prefix }) => specifier.startsWith(prefix));
    if (!alias) return undefined;
    resolved = path.join(root, alias.target, specifier.slice(alias.prefix.length));
  }
  const modulesDir = path.join(root, 'src', 'modules') + path.sep;
  if (!resolved.startsWith(modulesDir)) return undefined;
  return resolved.slice(modulesDir.length).split(path.sep)[0] || undefined;
}

module.exports = {
  meta: {
    type: 'problem',
    docs: { description: 'Không import chéo giữa các module src/modules/<ma>/.' },
    schema: [],
    messages: {
      cross:
        'Module "{{from}}" không được import module "{{to}}". Truyền dữ liệu qua tham số điều hướng có kiểu, hoặc đưa mã dùng chung vào src/core.',
    },
  },
  create(context) {
    const file = context.physicalFilename ?? context.filename;
    const own = moduleOf(file);
    if (!own) return {};

    function check(sourceNode) {
      if (!sourceNode || sourceNode.type !== 'Literal' || typeof sourceNode.value !== 'string') return;
      const to = targetModule(sourceNode.value, file, own.root);
      if (to && to !== own.name) {
        context.report({ node: sourceNode, messageId: 'cross', data: { from: own.name, to } });
      }
    }

    return {
      ImportDeclaration: (node) => check(node.source),
      ExportNamedDeclaration: (node) => check(node.source),
      ExportAllDeclaration: (node) => check(node.source),
      ImportExpression: (node) => check(node.source),
      TSImportType: (node) => check(node.argument?.literal ?? node.argument),
      CallExpression(node) {
        const callee = node.callee;
        const isRequire = callee.type === 'Identifier' && callee.name === 'require';
        const isMock =
          callee.type === 'MemberExpression' &&
          callee.object.type === 'Identifier' &&
          callee.object.name === 'jest' &&
          callee.property.type === 'Identifier' &&
          ['mock', 'requireActual', 'doMock'].includes(callee.property.name);
        if (isRequire || isMock) check(node.arguments[0]);
      },
    };
  },
};
