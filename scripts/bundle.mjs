import { mkdir, readFile, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { zipSync, unzipSync } from 'fflate'

const files = [
  'package.json',
  'LICENSE',
  'NOTICE',
  'panel/icon.svg',
  'panel/index.html',
  'panel/style.css',
  'panel/main.js',
]
const entries = {}
await mkdir('dist/extension/panel', { recursive: true })
for (const name of files) {
  entries[name] = await readFile(name)
  await writeFile('dist/extension/' + name, entries[name])
}
const { openchamber } = JSON.parse(entries['package.json'].toString())
assert.ok(entries[openchamber.icon]?.length, 'The ZIP must include the JSON sidebar icon')
assert.deepEqual(openchamber.contributes, {
  panel: { entry: 'panel/index.html', mobile: true },
  page: true,
  capabilities: [],
})
execFileSync(process.execPath, ['scripts/check.mjs', 'dist/extension'], { stdio: 'inherit' })
const zipName = 'openchamber-json-tools.zip'
const zip = zipSync(entries, { level: 9, mtime: new Date(2026, 0, 1) })
const extracted = unzipSync(zip)
assert.deepEqual(Object.keys(extracted), files)
for (const name of files) assert.ok(entries[name].equals(extracted[name]))
await writeFile('dist/' + zipName, zip)
const hash = createHash('sha256').update(zip).digest('hex')
await writeFile('dist/SHA256SUMS', hash + '  ' + zipName + '\n')
console.log('dist/' + zipName, hash)
