#!/usr/bin/env python3
"""Print the test vectors of one module, compactly, so agents never read the whole file.

Usage:
  python3 spec/vectors.py            # list module keys and vector counts
  python3 spec/vectors.py US-03      # vectors whose key starts with US-03
"""
import json
import sys
from pathlib import Path

DATA = json.loads((Path(__file__).with_name('test-vectors.json')).read_text(encoding='utf-8'))


def main(argv):
    modules = {k: v for k, v in DATA.items() if not k.startswith('_')}
    if len(argv) < 2:
        for key, vectors in modules.items():
            print(f'{key}\t{len(vectors)}')
        return 0
    matches = [k for k in modules if k.startswith(argv[1])]
    if not matches:
        print(f'No module key starts with {argv[1]!r}. Run without arguments to list keys.', file=sys.stderr)
        return 1
    print('_readme:', DATA['_readme'])
    for key in matches:
        print(f'## {key}')
        for vector in modules[key]:
            print(json.dumps(vector, ensure_ascii=False, separators=(',', ':')))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
