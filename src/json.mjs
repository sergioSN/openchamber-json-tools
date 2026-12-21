import { createScanner, parseTree, printParseErrorCode, SyntaxKind } from 'jsonc-parser'

export const maxInput = 1_000_000
const maxOutput = 5_000_000

function failure(text, offset, code) {
  const lines = text.slice(0, offset).split(/\r\n?|\n/)
  return { error: { code, offset, line: lines.length, column: lines.at(-1).length + 1 } }
}

// Check limits before letting a recursive parser see untrusted input.
export function inspect(text) {
  if (text.length > maxInput) return failure(text, 0, 'size')
  if (/^[ \t\r\n]*$/.test(text)) return { empty: true }
  const scan = createScanner(text, true)
  const stats = { keys: 0, depth: 0, objects: 0, arrays: 0, nulls: 0, duplicates: 0 }
  const expected = []
  let tokens = 0
  for (let kind = scan.scan(); kind !== SyntaxKind.EOF; kind = scan.scan()) {
    const at = scan.getTokenOffset()
    if (++tokens > 100_000) return failure(text, at, 'tokens')
    if (kind === SyntaxKind.OpenBraceToken || kind === SyntaxKind.OpenBracketToken) {
      expected.push(
        kind === SyntaxKind.OpenBraceToken ? SyntaxKind.CloseBraceToken : SyntaxKind.CloseBracketToken,
      )
      if (expected.length > 128) return failure(text, at, 'depth')
      stats.depth = Math.max(expected.length, stats.depth)
    } else if (kind === SyntaxKind.CloseBraceToken || kind === SyntaxKind.CloseBracketToken) {
      if (expected.pop() !== kind) return failure(text, at, 'InvalidSymbol')
    }
  }
  const errors = []
  const root = parseTree(text, errors, { allowTrailingComma: false, disallowComments: true })
  if (errors.length) return failure(text, errors[0].offset, printParseErrorCode(errors[0].error))
  // Check strict JSON grammar too. Never serialize the parsed JS value, which
  // would round large numeric ids and remove repeated keys.
  try {
    JSON.parse(text)
  } catch (e) {
    return failure(text, Number(/position (\d+)/.exec(e.message)?.[1] || 0), 'InvalidSymbol')
  }
  function visit(node) {
    if (node.type === 'object') {
      stats.objects++
      const keys = new Set()
      for (const field of node.children) {
        const [key, value] = field.children
        stats.keys++
        if (keys.has(key.value)) stats.duplicates++
        keys.add(key.value)
        visit(value)
      }
    } else if (node.type === 'array') {
      stats.arrays++
      node.children.forEach(visit)
    } else if (node.type === 'null') stats.nulls++
  }
  visit(root)
  return { text, root, stats }
}

export function pointer(base, key) {
  return base + '/' + String(key).replaceAll('~', '~0').replaceAll('/', '~1')
}
export function children(node) {
  if (node.type === 'object')
    return node.children.map((field) => ({ key: field.children[0].value, node: field.children[1] }))
  if (node.type === 'array') return node.children.map((child, index) => ({ key: index, node: child }))
  return []
}
export function raw(text, node) {
  return text.slice(node.offset, node.offset + node.length)
}

export function format({ text, root }, spaces = 2) {
  if (![0, 2, 4].includes(spaces)) throw new RangeError('indent')
  const parts = []
  let count = 0
  function push(part) {
    count += part.length
    if (count > maxOutput) throw new RangeError('output')
    parts.push(part)
  }
  const indent = (level) => (spaces ? '\n' + ' '.repeat(level * spaces) : '')
  function write(node, level) {
    if (node.type !== 'object' && node.type !== 'array') return push(raw(text, node))
    const object = node.type === 'object'
    push(object ? '{' : '[')
    node.children.forEach((elem, index) => {
      if (index) push(',')
      push(indent(level + 1))
      if (object) {
        push(raw(text, elem.children[0]))
        push(spaces ? ': ' : ':')
        write(elem.children[1], level + 1)
      } else write(elem, level + 1)
    })
    if (node.children.length) push(indent(level))
    push(object ? '}' : ']')
  }
  write(root, 0)
  return parts.join('')
}

// Recovery is always explicit. Only consider complete objects and arrays,
// never an arbitrary valid subtree of a broken document.
export function extract(text) {
  if (text.length > maxInput) return null
  const source = text.trim()
  const valid = (value) => {
    if (!value || !/^[{\[]/.test(value)) return false
    try {
      JSON.parse(value)
      return true
    } catch {
      return false
    }
  }
  if (source.startsWith('"')) {
    try {
      const inner = JSON.parse(source)
      return typeof inner === 'string' && valid(inner.trim()) ? { action: 'unescape', text: inner } : null
    } catch {
      /* A prefixed log can contain quotes. */
    }
  }
  if (source.includes('\n')) {
    const lines = source
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean)
    if (lines.length > 1 && lines.every((line) => /^[{\[]/.test(line))) {
      if (lines.length > 10000 || !lines.every(valid)) return null
      const array = '[' + lines.join(',') + ']'
      return array.length <= maxInput ? { action: 'lines', text: array } : null
    }
  }
  let candidate = null
  for (let i = 0; i < source.length; i++) {
    if (source[i] !== '{' && source[i] !== '[') continue
    const start = i
    let level = 1,
      inString = false
    while (++i < source.length) {
      const ch = source[i]
      if (inString && ch === '\\') {
        i++
        continue
      }
      if (ch === '"') inString = !inString
      if (inString) continue
      if (ch === '{' || ch === '[') level++
      else if ((ch === '}' || ch === ']') && !--level) break
    }
    if (level) return null
    const snippet = source.slice(start, i + 1)
    if (valid(snippet)) {
      if (candidate) return null
      candidate = snippet
    }
  }
  return candidate && candidate !== source ? { action: 'extract', text: candidate } : null
}
