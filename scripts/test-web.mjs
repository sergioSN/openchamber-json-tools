// Start the real Web host with an isolated home and a synthetic project.
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { existsSync } from 'node:fs'
import { mkdtemp, mkdir, rm } from 'node:fs/promises'
import { resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { createServer } from 'node:net'
import { setTimeout as delay } from 'node:timers/promises'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const binary = process.env.OPENCHAMBER_BIN || resolve('dist/host/node_modules/.bin/openchamber')
assert(existsSync(binary), 'Install @openchamber/web under dist/host or set OPENCHAMBER_BIN.')
const es = process.env.TEST_LOCALE === 'es'
const archive = process.env.EXTENSION_SOURCE || resolve('dist/openchamber-json-tools.zip')
const dir = await mkdtemp(resolve(process.env.OPENCHAMBER_TEST_ROOT || tmpdir(), 'json-tools-'))
const project = dir + '/sandbox'
await mkdir(project)
const address = '127.0.0.1'
const listener = createServer()
listener.listen(0, address)
await once(listener, 'listening')
const port = listener.address().port
await new Promise((r) => listener.close(r))
const url = 'http://' + address + ':' + port
const app = spawn(binary, ['serve', '--foreground', '--host', address, '--port', String(port)], {
  cwd: project,
  env: {
    HOME: dir,
    PATH: process.env.PATH,
    LANG: 'C.UTF-8',
    XDG_CONFIG_HOME: dir + '/.config',
    XDG_CACHE_HOME: dir + '/.cache',
    XDG_DATA_HOME: dir + '/.local/share',
    XDG_STATE_HOME: dir + '/.local/state',
    OPENCHAMBER_DATA_DIR: dir + '/.openchamber',
    OPENCHAMBER_RELAY_HOST: 'off',
  },
  stdio: 'ignore',
})
const stopped = once(app, 'exit')
let browser, page
async function ready(get, label, timeout = 20000) {
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    const value = await get()
    if (value) return value
    await delay(120)
  }
  throw new Error('Timed out waiting for ' + label)
}
try {
  await ready(
    () =>
      fetch(url).then(
        (r) => r.ok,
        () => false,
      ),
    'the Web host',
    60000,
  )
  const executablePath =
    process.env.CHROME_BIN || ['/usr/bin/chromium', '/usr/bin/google-chrome'].find(existsSync)
  browser = await chromium.launch({
    ...(executablePath ? { executablePath } : { channel: 'chrome' }),
    args: ['--disable-dev-shm-usage'],
  })
  page = await browser.newPage({
    locale: es ? 'es-ES' : 'en-US',
    viewport: { width: es ? 1040 : 1320, height: es ? 910 : 730 },
  })
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.setDefaultTimeout(18000)
  const button = (name) => page.getByRole('button', { name, exact: typeof name === 'string' }).first()
  // Keep the real extension installation and project APIs available when background
  // checks wait for the public network and starve the browser's loopback connections.
  await page.route(
    /\/api\/(?:openchamber\/(?:update-check|models-metadata)|opencode\/upgrade-status|source-control\/gitlab\/auth\/status)(?:\?|$)/,
    (route) => route.abort('internetdisconnected'),
  )
  await page.goto(url)
  await button(es ? 'Configuración' : 'Settings').waitFor()
  await button(es ? 'Elegir proyecto' : 'Choose project').click()
  await page.getByRole('option', { name: es ? /Añadir proyecto/ : /Add project/ }).click()
  await button(es ? 'Añadir' : 'Add').click()
  await button('sandbox').waitFor()
  await button(es ? 'Configuración' : 'Settings').click()
  await button(es ? 'Extensiones' : 'Extensions').click()
  await button(es ? /^Añadir extensión Carpeta/ : /^Add extension Folder/).click()
  await page.getByRole('textbox', { name: es ? 'Carpeta, ZIP o URL' : 'Folder, ZIP, or URL' }).fill(archive)
  await button(es ? /^Añadir extensión desde/ : /^Add extension from/).click()
  const enabled = button(es ? /^Activado JSON Tools/ : /^Enabled JSON Tools/)
  const allow = button(es ? /Permitir y (activar|habilitar)/i : /Allow and enable/i)
  await ready(async () => (await enabled.isVisible()) || (await allow.isVisible()), 'the extension', 90000)
  if (await allow.isVisible()) await allow.click()
  await enabled.waitFor({ timeout: 60000 })
  await button(es ? 'Cerrar configuración' : 'Close settings').click()
  console.log('Installed JSON Tools')
  const sidebar = button(/JSON Tools/)
  // OpenChamber renders package SVGs as masks. A missing icon silently falls
  // back to the generic apps glyph even when the extension opens successfully.
  await ready(
    () =>
      sidebar.evaluate((el) =>
        Array.from(el.querySelectorAll('[aria-hidden="true"]')).some((icon) =>
          getComputedStyle(icon).maskImage.startsWith('url('),
        ),
      ),
    'the JSON icon in the sidebar',
  )
  console.log('Verified the custom JSON sidebar icon')
  await sidebar.click()
  const frame = await ready(
    () => page.frames().find((f) => f.url().includes('/panel/index.html')),
    'JSON Tools',
  )
  const click = (id) => frame.locator('#' + id).click()
  await frame.waitForFunction(
    (lang) => document.documentElement.lang === lang && document.documentElement.dataset.ocSurface,
    es ? 'es' : 'en',
  )
  console.log('Surface', await frame.evaluate(() => document.documentElement.dataset.ocSurface))
  await click('example')
  await frame.locator('#status.ok').waitFor()
  await frame.locator('#result .cm-content').getByText('9007199254740993', { exact: true }).waitFor()
  const shot = async (name) => {
    if (process.env.SCREENSHOTS !== '1') return
    await page.locator('[data-sonner-toast]').first().waitFor({ state: 'hidden' })
    const box = await (await frame.frameElement()).boundingBox()
    assert(box && box.width > 280)
    await mkdir('docs/images', { recursive: true })
    await page.screenshot({
      path: 'docs/images/' + name + (es ? '-es' : '') + '.png',
      clip: box,
      animations: 'disabled',
    })
  }
  await shot('formatted')
  await frame.locator('[data-mode=tree]').click()
  await frame.locator('summary').filter({ hasText: 'context' }).click()
  await frame.locator('summary').filter({ hasText: 'exception' }).click()
  await shot('tree')
  await frame.locator('#tree input').fill('string')
  await frame.getByText('/context/exception/message', { exact: true }).waitFor()
  await frame.locator('#tree input').fill('9007199254740993')
  await frame.getByText('/context/request/id', { exact: true }).waitFor()
  await click('add')
  await frame.locator('#source .cm-content').focus()
  await page.keyboard.insertText('{"okay": }')
  await frame.locator('#status.error').waitFor()
  await click('status')
  await page.keyboard.press('Control+a')
  await page.keyboard.insertText('2026-02-01 WARN {"token":"synthetic"}')
  await click('extract')
  await frame.locator('#status.ok').waitFor()
  await frame.locator('[data-mode=compact]').click()
  assert.equal(await frame.locator('#result .cm-content').innerText(), '{"token":"synthetic"}')
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: url })
  await click('copy')
  await ready(
    async () => (await frame.locator('#toast').isVisible()) || (await frame.locator('#manual').isVisible()),
    'copy feedback',
  )
  if (await frame.locator('#manual').isVisible()) {
    assert.equal(await frame.locator('#manual textarea').inputValue(), '{"token":"synthetic"}')
    await frame.locator('#manual button').click()
  } else {
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), '{"token":"synthetic"}')
    console.log('Clipboard matches compact JSON')
  }
  await click('clear')
  await frame.locator('#clear:disabled').waitFor({ state: 'attached' })
  await page.keyboard.press('Control+z')
  await frame.locator('#status.ok').waitFor()
  assert.equal(await frame.locator('#result .cm-content').innerText(), '{"token":"synthetic"}')
  await frame.locator('#source .cm-content').focus()
  await page.keyboard.press('Control+f')
  await frame.locator('#source .cm-search').waitFor()
  assert.ok(
    (await frame.locator('#source .cm-search').innerText()).includes(es ? 'reemplazar todos' : 'replace all'),
  )
  await page.keyboard.press('Escape')
  const close = frame.locator('.tab.active button+button')
  await close.click()
  await click('cancel')
  assert.equal(await frame.locator('.tab').count(), 3)
  await close.click()
  await click('discard')
  assert.equal(await frame.locator('.tab').count(), 2)
  assert.match(await frame.locator('#source .cm-content').innerText(), /WARN/)
  await frame.getByRole('button', { name: 'JSON 1', exact: true }).click()
  await frame.locator('[data-mode=pretty]').click()
  await click('find')
  await frame.locator('#result .cm-search').waitFor()
  assert.deepEqual(errors, [])
  console.log(
    'Verified formatting, numeric precision, tree, search, tabs, invalid input, log extraction and copy feedback',
  )
} catch (error) {
  if (page) {
    await page.screenshot({ path: 'dist/web-failure.png' }).catch(() => {})
    console.error(
      await page.getByRole('button').evaluateAll((bs) =>
        bs
          .map((b) => b.getAttribute('aria-label') || b.title)
          .filter((l) => l && /json|extension|panel/i.test(l))
          .slice(0, 20),
      ),
    )
  }
  throw error
} finally {
  await browser?.close()
  app.kill('SIGTERM')
  const stop = setTimeout(() => app.kill('SIGKILL'), 10000)
  await stopped
  clearTimeout(stop)
  await rm(dir, { recursive: true, force: true })
}
