import { EditorState, Compartment } from '@codemirror/state'
import {
  EditorView,
  keymap,
  lineNumbers,
  placeholder,
  highlightActiveLine,
  highlightActiveLineGutter,
} from '@codemirror/view'
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import { searchKeymap, search, openSearchPanel } from '@codemirror/search'
import { syntaxHighlighting, HighlightStyle, foldGutter, foldKeymap } from '@codemirror/language'
import { json } from '@codemirror/lang-json'
import { tags } from '@lezer/highlight'
import { maxInput } from './json.mjs'

const highlight = HighlightStyle.define([
  { tag: tags.propertyName, color: 'var(--key)' },
  { tag: tags.string, color: 'var(--str)' },
  { tag: tags.number, color: 'var(--num)' },
  { tag: [tags.bool, tags.null], color: 'var(--bool)', fontWeight: 600 },
  { tag: tags.invalid, textDecoration: 'underline wavy var(--error)' },
])
const wrap = new Compartment()
const lang = new Compartment()
const span = {
  Find: 'Buscar',
  Replace: 'Reemplazar',
  replace: 'reemplazar',
  'replace all': 'reemplazar todos',
  next: 'siguiente',
  previous: 'anterior',
  all: 'todos',
  'match case': 'mayúsculas',
  'by word': 'palabra',
  regexp: 'expresión regular',
  close: 'cerrar',
  'Fold line': 'Plegar línea',
  'Unfold line': 'Desplegar línea',
}
export function editor(parent, { readOnly = false, change, parse, tooLarge }) {
  let wrapped = true
  let locale = []
  function state(text) {
    return EditorState.create({
      doc: text,
      extensions: [
        lineNumbers(),
        highlightActiveLineGutter(),
        foldGutter(),
        json(),
        syntaxHighlighting(highlight),
        lang.of(locale),
        wrap.of(wrapped ? EditorView.lineWrapping : []),
        search({ top: true }),
        EditorView.contentAttributes.of({
          spellcheck: 'false',
          autocapitalize: 'off',
          autocorrect: 'off',
          'data-gramm': 'false',
        }),
        readOnly
          ? [
              EditorState.readOnly.of(true),
              EditorView.editable.of(false),
              EditorView.contentAttributes.of({ tabindex: '0' }),
            ]
          : [
              history(),
              highlightActiveLine(),
              EditorState.changeFilter.of((tr) => {
                if (tr.newDoc.length <= maxInput) return true
                tooLarge()
                return false
              }),
              EditorView.updateListener.of((update) => {
                if (update.docChanged) change(update.state.doc.toString())
              }),
            ],
        keymap.of([
          {
            key: 'Mod-Enter',
            run: () => {
              parse()
              return true
            },
          },
          ...searchKeymap,
          ...foldKeymap,
          ...defaultKeymap,
          ...(readOnly ? [] : [...historyKeymap, indentWithTab]),
        ]),
      ],
    })
  }
  const view = new EditorView({ parent, state: state('') })
  return {
    localize(es, description, hint) {
      locale = [
        EditorState.phrases.of(es ? span : {}),
        EditorView.contentAttributes.of({ 'aria-label': description }),
        hint ? placeholder(hint) : [],
      ]
      view.dispatch({ effects: lang.reconfigure(locale) })
    },
    set(text) {
      view.setState(state(text))
    },
    focus() {
      view.focus()
    },
    replace(text) {
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: text },
        selection: { anchor: 0 },
      })
      view.focus()
    },
    go(offset) {
      const pos = Math.min(offset, view.state.doc.length)
      view.dispatch({
        selection: { anchor: pos, head: Math.min(pos + 1, view.state.doc.length) },
        scrollIntoView: true,
      })
      view.focus()
    },
    find() {
      openSearchPanel(view)
    },
    toggle(on) {
      wrapped = on
      view.dispatch({ effects: wrap.reconfigure(on ? EditorView.lineWrapping : []) })
    },
    snapshot() {
      return view.state
    },
    restore(saved) {
      view.setState(saved)
      view.dispatch({
        effects: [lang.reconfigure(locale), wrap.reconfigure(wrapped ? EditorView.lineWrapping : [])],
      })
    },
  }
}
