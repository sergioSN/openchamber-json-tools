import { children, raw, pointer } from './json.mjs'
import { icon } from './strings.mjs'

function el(tag, css, text) {
  const element = document.createElement(tag)
  element.className = css
  if (text !== undefined) element.textContent = text
  return element
}
function action(label, symbol, fn) {
  const btn = el('button', '')
  btn.type = 'button'
  btn.title = label
  btn.setAttribute('aria-label', label)
  btn.append(icon(symbol))
  btn.onclick = (event) => {
    event.preventDefault()
    fn()
  }
  return btn
}

export function tree(container, report, t, copy, open) {
  const filter = el('input', 'filter')
  filter.type = 'search'
  filter.placeholder = t('filter')
  filter.setAttribute('aria-label', t('filter'))
  const list = el('div', 'nodes')
  container.replaceChildren(filter, list)
  function branch(key, node, path, expanded = false, flat = false) {
    const group = node.type === 'object' || node.type === 'array'
    const expandable = group && node.children.length && !flat
    const base = el(expandable ? 'details' : 'div', 'branch')
    const row = el(expandable ? 'summary' : 'div', 'row')
    base.append(row)
    const value = group
      ? node.type === 'object'
        ? '{' + node.children.length + '}'
        : '[' + node.children.length + ']'
      : raw(report.text, node)
    const name = flat ? path : typeof key === 'number' ? '[' + key + ']' : JSON.stringify(key)
    const label = el('span', 'name', path ? name : t('root'))
    label.title = path
    row.append(label, el('span', 'value ' + node.type, value))
    if (node.type === 'string' && /^[{\[]/.test(node.value.trimStart())) {
      row.append(action(t('unescape'), 'plus', () => open(node.value)))
    }
    if (path) row.append(action(t('copyPath'), 'route', () => copy(path)))
    row.append(
      action(t('copyValue'), 'copy', () =>
        copy(node.type === 'string' ? node.value : raw(report.text, node)),
      ),
    )
    if (expandable) {
      const nest = el('div', 'nest')
      base.append(nest)
      const populate = () => {
        if (base.open && !nest.firstChild) {
          const entries = children(node)
          page(nest, entries, ({ key, node }) => branch(key, node, pointer(path, key)))
        }
      }
      base.ontoggle = populate
      base.open = expanded
      if (expanded) populate()
    }
    return base
  }
  function page(parent, entries, render) {
    let i = 0
    const more = el('button', 'more', t('more'))
    const append = () => {
      more.remove()
      const end = Math.min(entries.length, i + 80)
      for (; i < end; i++) parent.append(render(entries[i]))
      if (i < entries.length) parent.append(more)
    }
    more.onclick = append
    append()
  }
  function draw() {
    const term = filter.value.trim().toLowerCase()
    list.replaceChildren()
    if (!term) {
      list.append(branch('', report.root, '', true))
      return
    }
    const matches = []
    function walk(node, key, path) {
      const field = String(key).toLowerCase()
      const value = node.children
        ? ''
        : (node.type === 'string' ? node.value : raw(report.text, node)).toLowerCase()
      if (field.includes(term) || value.includes(term)) matches.push({ key, node, path })
      for (const entry of children(node)) walk(entry.node, entry.key, pointer(path, entry.key))
    }
    walk(report.root, '', '')
    if (!matches.length) list.append(el('div', 'none', t('none')))
    else page(list, matches, ({ key, node, path }) => branch(key, node, path, false, true))
  }
  filter.oninput = draw
  draw()
}
