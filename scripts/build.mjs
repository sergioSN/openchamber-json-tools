import { readFile, writeFile } from 'node:fs/promises'
import { build } from 'esbuild'

const panel = await build({
  entryPoints: ['src/main.mjs'],
  outfile: 'panel/main.js',
  target: 'es2022',
  platform: 'browser',
  format: 'iife',
  bundle: true,
  minify: true,
  charset: 'utf8',
  supported: { 'template-literal': false },
  legalComments: 'none',
  metafile: true,
})
const packages = new Set()
for (const output of Object.values(panel.metafile.outputs)) {
  for (const [file, { bytesInOutput }] of Object.entries(output.inputs)) {
    if (!bytesInOutput) continue
    const dir = file.match(/^(.*node_modules\/(?:@[^/]+\/)?[^/]+)\//)?.[1]
    if (dir) packages.add(dir)
  }
}
const notices = ['Third-party software included in panel/main.js']
for (const dir of [...packages].sort()) {
  const pkg = JSON.parse(await readFile(dir + '/package.json', 'utf8'))
  const license = await readFile(dir + '/LICENSE', 'utf8').catch(() => readFile(dir + '/LICENSE.md', 'utf8'))
  notices.push(
    `--- ${pkg.name} ${pkg.version} (${pkg.license}) ---\n\n${license
      .replace(/\r\n?/g, '\n')
      .replace(/[ \t]+$/gm, '')
      .trim()}`,
  )
}
await writeFile('NOTICE', notices.join('\n\n') + '\n')
