import { connectHost } from '@openchamber/sdk'
import { applyHostReady } from '@openchamber/sdk/ui'
import { editor } from './editor.mjs'
import { inspect, format, extract, maxInput } from './json.mjs'
import { tree } from './tree.mjs'
import { icon, words } from './strings.mjs'

const $ = (id) => document.getElementById(id)
const host = connectHost()
let es = false,
  pageGuard = false,
  wrapped = true
let next = 1,
  active,
  report,
  extracted,
  timer,
  toastTimer,
  pendingClose
const tabs = []
const t = (key) => words[key]?.[es ? 1 : 0] || key
const example =
  '{"message":"Could not create invoice","context":{"exception":{"class":"TypeError","message":"Expected a string, received null","code":0,"file":"src/Billing/Invoice.php:42"},"request":{"method":"POST","tags":["billing","retry"],"id":9007199254740993}},"level":500,"level_name":"ERROR","channel":"app","timestamp":"2026-04-08T09:32:11Z","retry":false,"response":null}'
function notify(text) {
  clearTimeout(toastTimer)
  $('toast').textContent = text
  $('toast').hidden = false
  toastTimer = setTimeout(() => ($('toast').hidden = true), 2400)
}
async function copy(text) {
  try {
    if (text.length && text.length <= 32_000 && document.documentElement.dataset.ocSurface) {
      await host.writeClipboard(text)
    } else {
      await navigator.clipboard.writeText(text)
    }
  } catch {
    // Embedded frames may lack clipboard access. Keep a manual copy path.
    const manual = $('manual'),
      area = manual.querySelector('textarea')
    area.value = text
    manual.showModal()
    area.focus()
    area.select()
    try {
      if (!document.execCommand('copy')) return
    } catch {
      return
    }
    manual.close()
  }
  notify(t('copied'))
}
$('manual').querySelector('button').onclick = () => $('manual').close()
$('manual').onclose = () => {
  $('manual').querySelector('textarea').value = ''
}
function dirty() {
  if (pageGuard) host.reportPageDirty({ dirty: tabs.some((tab) => tab.text.length > 0) })
}
const source = editor($('source'), {
  change(text) {
    active.text = text
    active.output = ''
    updateSize()
    dirty()
    clearTimeout(timer)
    $('status').textContent = t('pending')
    $('status').disabled = true
    $('extract').hidden = true
    $('copy').disabled = true
    $('find').disabled = true
    $('preview').classList.add('pending')
    timer = setTimeout(parse, 170)
  },
  parse,
  tooLarge: () => notify(t('size')),
})
const result = editor($('result'), { readOnly: true, parse })
function updateSize() {
  const bytes = new TextEncoder().encode(active.text).length
  $('bytes').textContent = bytes >= 1024 ? (bytes / 1024).toFixed(1) + ' KB' : bytes + ' B'
  $('clear').disabled = !active.text
}
function drawTabs() {
  $('tabs').replaceChildren()
  for (const tab of tabs) {
    const wrapper = document.createElement('span')
    const label = 'JSON ' + tab.id
    wrapper.className = tab === active ? 'tab active' : 'tab'
    const btn = document.createElement('button')
    btn.append(icon('json'), label)
    btn.setAttribute('aria-pressed', String(tab === active))
    btn.onclick = () => select(tab)
    const close = document.createElement('button')
    close.title = t('close') + ' ' + label
    close.setAttribute('aria-label', close.title)
    close.append(icon('close'))
    close.onclick = () => {
      if (!tab.text) return remove(tab)
      pendingClose = tab
      $('confirm').showModal()
      $('cancel').focus()
    }
    wrapper.append(btn, close)
    $('tabs').append(wrapper)
  }
  $('tabs').querySelector('.active')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}
function remove(tab) {
  const pos = tabs.indexOf(tab)
  tabs.splice(pos, 1)
  if (tab === active) {
    active = undefined
    if (tabs.length) select(tabs[Math.min(pos, tabs.length - 1)])
    else add()
  } else drawTabs()
  dirty()
}
$('cancel').onclick = () => $('confirm').close()
$('discard').onclick = () => {
  const target = pendingClose
  $('confirm').close()
  if (target) remove(target)
}
$('confirm').onclose = () => {
  pendingClose = undefined
}
function select(tab) {
  if (tab === active) return
  if (active) active.state = source.snapshot()
  active = tab
  if (tab.state) source.restore(tab.state)
  else source.set(tab.text)
  drawTabs()
  updateSize()
  parse()
  source.focus()
}
function add(text = '') {
  if (tabs.length >= 12) return notify(t('tooMany'))
  if (text.length > maxInput) return notify(t('size'))
  const tab = { id: next++, text, mode: 'pretty', indent: 2 }
  tabs.push(tab)
  select(tab)
  dirty()
}
function parse() {
  clearTimeout(timer)
  $('preview').classList.remove('pending')
  report = inspect(active.text)
  extracted = null
  if (
    (report.error && !['size', 'depth', 'tokens'].includes(report.error.code)) ||
    report.root?.type === 'string'
  ) {
    extracted = extract(active.text)
  }
  $('extract').hidden = !extracted
  $('extract').querySelector('span').textContent = t(
    report.root
      ? 'unescape'
      : active.text.trim().includes('\n') && extracted?.startsWith('[')
        ? 'lines'
        : 'extract',
  )
  const s = $('status')
  const err = report.error
  const label = err
    ? t('line') + ' ' + err.line + ', ' + t('column') + ' ' + err.column + ' · ' + t(err.code)
    : report.empty
      ? t('waiting')
      : t('ready')
  s.className = err ? 'error' : report.empty ? '' : 'ok'
  s.disabled = !err
  s.title = err ? label + ' · ' + t('go') : label
  s.replaceChildren()
  if (!report.empty) s.append(icon(err ? 'alert' : 'check'))
  const text = document.createElement('span')
  text.textContent = label
  s.append(text)
  render()
}
function render() {
  const mode = active.mode
  const isTree = mode === 'tree'
  const valid = !!report.root
  const failed = report.error
  for (const btn of document.querySelectorAll('[data-mode]'))
    btn.setAttribute('aria-pressed', String(btn.dataset.mode === mode))
  $('indent').hidden = mode !== 'pretty'
  $('indent').value = String(active.indent)
  $('wrap').hidden = isTree
  $('result').hidden = !valid || isTree
  $('tree').hidden = !valid || !isTree
  $('tree').replaceChildren()
  $('find').disabled = !valid
  $('copy').disabled = !valid
  $('empty').hidden = valid
  $('stats').replaceChildren()
  active.output = ''
  if (!valid) {
    result.set('')
    $('empty-title').textContent = t(failed ? 'invalid' : 'empty')
    $('empty-help').textContent = failed ? (extracted ? t('useExtract') : t(failed.code)) : t('help')
    return
  }
  for (const field of ['keys', 'depth', 'objects', 'arrays', 'nulls', 'duplicates']) {
    if (field === 'duplicates' && !report.stats[field]) continue
    const stat = document.createElement('span')
    const count = document.createElement('b')
    count.textContent = report.stats[field]
    stat.append(t(field === 'depth' ? 'depthStat' : field) + ' ', count)
    if (field === 'duplicates') stat.className = 'warn'
    $('stats').append(stat)
  }
  if (isTree) {
    result.set('')
    tree($('tree'), report, t, copy, add)
    active.output = format(report, 0)
    return
  }
  try {
    active.output = format(report, mode === 'compact' ? 0 : active.indent)
  } catch (error) {
    if (!(error instanceof RangeError)) throw error
    active.mode = 'compact'
    notify(t('large'))
    return render()
  }
  result.set(active.output)
}
$('parse').onclick = parse
$('status').onclick = () => {
  if (report.error) source.go(report.error.offset)
}
$('example').onclick = () => (active.text ? add(example) : source.replace(example))
$('clear').onclick = () => source.replace('')
$('extract').onclick = () => {
  if (extracted) add(extracted)
}
$('add').onclick = () => add()
$('copy').onclick = () => copy(active.output)
$('indent').onchange = (event) => {
  active.indent = Number(event.target.value)
  parse()
}
$('wrap').onclick = () => {
  wrapped = !wrapped
  source.toggle(wrapped)
  result.toggle(wrapped)
  $('wrap').setAttribute('aria-pressed', String(wrapped))
}
function find() {
  if (!report?.root) return
  if (active.mode === 'tree') $('tree').querySelector('input')?.focus()
  else result.find()
}
$('find').onclick = find
for (const button of document.querySelectorAll('[data-mode]')) {
  button.onclick = () => {
    active.mode = button.dataset.mode
    parse()
  }
}
window.addEventListener('keydown', (e) => {
  if (
    (e.metaKey || e.ctrlKey) &&
    e.key.toLowerCase() === 'f' &&
    $('preview').contains(e.target) &&
    active.mode === 'tree'
  ) {
    e.preventDefault()
    find()
  }
})
for (const el of document.querySelectorAll('[data-icon]')) el.prepend(icon(el.dataset.icon))
function language() {
  document.documentElement.lang = es ? 'es' : 'en'
  for (const el of document.querySelectorAll('[data-label]')) el.textContent = t(el.dataset.label)
  for (const el of document.querySelectorAll('[data-tip]')) {
    el.title = t(el.dataset.tip)
    el.setAttribute('aria-label', el.title)
  }
  source.localize(es, t('input'), t('placeholder'))
  result.localize(es, t('pretty'))
  if (active) {
    drawTabs()
    parse()
  }
}
language()
add()
host.onReady((ctx) => {
  applyHostReady(ctx, document.documentElement)
  pageGuard = ctx.surface === 'page' && ctx.features?.pageDirtyGuard === true
  const spanish = /^es\b/i.test(ctx.locale)
  if (spanish !== es) {
    es = spanish
    language()
  }
  dirty()
})
window.addEventListener('pagehide', () => host.dispose(), { once: true })
