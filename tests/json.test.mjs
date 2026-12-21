import assert from 'node:assert/strict'
import test from 'node:test'
import { inspect, format, extract, children, pointer } from '../src/json.mjs'

test('formats a single-line event with quoted braces and preserves every token', () => {
  const input = String.raw`{ "msg":"}\" [", "id":90071992547409931234, "id":1.230e-9, "nulls":[null,-0], "esc":"\u0041" }`
  const report = inspect(input)
  assert.equal(report.stats.keys, 5)
  assert.equal(report.stats.depth, 2)
  assert.equal(report.stats.duplicates, 1)
  assert.equal(report.stats.nulls, 1)
  const compact = String.raw`{"msg":"}\" [","id":90071992547409931234,"id":1.230e-9,"nulls":[null,-0],"esc":"\u0041"}`
  assert.equal(format(report, 0), compact)
  assert.equal(format(inspect(format(report, 4)), 0), compact)
})
test('keeps object order, empty containers and untrusted text', () => {
  const input = '{"10": [],"2": {}, "__proto__": "<img onerror=alert()>"}'
  const report = inspect(input)
  assert.equal(format(report, 2), '{\n  "10": [],\n  "2": {},\n  "__proto__": "<img onerror=alert()>"\n}')
  assert.deepEqual(
    children(report.root).map((child) => child.key),
    ['10', '2', '__proto__'],
  )
  assert.equal({}.polluted, undefined)
})
test('reports the exact location of a missing value', () => {
  const { error } = inspect('{\n  "value": }\n')
  assert.deepEqual([error.line, error.column, error.offset], [2, 12, 13])
})
test('rejects mismatched brackets before a recursive parser can overflow', () => {
  for (const bad of ['[},', '{],']) {
    const { error } = inspect(bad.repeat(12000))
    assert.equal(error.offset, 1)
  }
})
for (const bad of [
  '//abcd\n{}',
  '{a:1}',
  '{"x": [1,]}',
  '[1,,2]',
  '01',
  '1.',
  '{}{}',
  'null false',
  String.raw`"\q"`,
  '[1',
  '"test\n"',
  '+4',
  '[--2]',
]) {
  test('rejects invalid JSON ' + JSON.stringify(bad), () => assert.ok(inspect(bad).error))
}
test('empty input and primitive values are distinct', () => {
  assert.ok(inspect('  \n').empty)
  for (const sample of ['false', 'null', '"👋"', '0', '1e3000'])
    assert.equal(format(inspect(sample), 0), sample)
})
test('handles depth, input size and token limits without exhausting the stack', () => {
  assert.equal(inspect('['.repeat(15000) + ']'.repeat(15000)).error.code, 'depth')
  assert.equal(inspect(' '.repeat(1000001)).error.code, 'size')
  assert.equal(inspect('[' + '0,'.repeat(60000) + '0]').error.code, 'tokens')
})
test('extracts one complete event or a series of JSON lines without combining broken JSON', () => {
  assert.deepEqual(extract('12:00 [INFO] {"ok":true,"text":"}"} done'), {
    action: 'extract',
    text: '{"ok":true,"text":"}"}',
  })
  assert.deepEqual(extract('{"a":1}\n{"a":2}'), { action: 'lines', text: '[{"a":1},{"a":2}]' })
  assert.deepEqual(extract('INFO\n[1]'), { action: 'extract', text: '[1]' })
  assert.equal(extract('[1]\n[2,]'), null)
  assert.equal(extract('"string [1] tail"'), null)
  assert.equal(extract('{"x":{"a":1}'), null)
  assert.equal(extract('not JSON'), null)
  assert.equal(extract('{"a":1} {"b":2}'), null)
  assert.deepEqual(extract(JSON.stringify('{"a":1}')), { action: 'unescape', text: '{"a":1}' })
})
test('uses RFC 6901 escaping for object and array paths', () => {
  assert.equal(pointer(pointer('', 'a/b~c'), 0), '/a~1b~0c/0')
  assert.equal(pointer('', ''), '/')
  const rows = children(inspect('["row"]').root)
  assert.equal(rows[0].key, 0)
})
test('keeps valid values through changes to indentation', () => {
  for (const value of [
    true,
    '',
    null,
    [],
    {},
    { data: [1, {}, [0, '\\"', null, true, false, 'ñ漢字']] },
    ['a\nb', ' ', '💡'],
  ]) {
    const src = JSON.stringify(value)
    for (const n of [0, 2, 4]) assert.equal(format(inspect(src), n), JSON.stringify(value, null, n))
  }
})
