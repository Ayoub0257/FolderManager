import { useRef, useState } from 'react'
import type { View } from './session'
import type { Entry } from './model'

// Focus drives preview. Only explicit selection gestures edit the checked list.
export function useSelection(view: View, files: Entry[]) {
  const [focus, show] = useState(view.focus ?? view.ids.at(-1) ?? '')
  const [ids, set] = useState(view.focus === undefined && view.ids.length === 1 ? [] : view.ids)
  const anchor = useRef(focus)
  const includeFocus = useRef(true)
  const index = new Map(files.map((f) => [f.id, f]))
  const checked = ids.filter((id) => index.has(id) && !index.get(id)!.deferred)
  function preview(id: string) {
    includeFocus.current = true
    anchor.current = id
    show(id)
  }
  function pick(order: Entry[], id: string, ctrl = false, shift = false, box = false) {
    if (shift) {
      const a = order.findIndex((f) => f.id === anchor.current)
      const b = order.findIndex((f) => f.id === id)
      if (a >= 0 && b >= 0) {
        const range = order.slice(Math.min(a, b), Math.max(a, b) + 1).map((f) => f.id)
        if (a > b) range.reverse()
        set([...new Set([...checked, ...range])])
        show(id)
        return
      }
    }
    if (ctrl || box) {
      const basis =
        !box && includeFocus.current && !checked.length && focus !== id && order.some((f) => f.id === focus)
          ? [focus]
          : checked
      set(basis.includes(id) ? basis.filter((v) => v !== id) : [...basis, id])
    }
    preview(id)
    if (ctrl || box) includeFocus.current = false
  }
  function all(order: Entry[], toggle = false) {
    const visible = new Set(order.map((f) => f.id))
    const selected = new Set(checked)
    if (toggle && order.every((f) => selected.has(f.id))) {
      includeFocus.current = false
      set(checked.filter((id) => !visible.has(id)))
    } else {
      set([...new Set([...checked, ...visible])])
      anchor.current = order[0]?.id || ''
      if (order.length && !visible.has(focus)) show(order[0].id)
    }
  }
  return {
    focus,
    preview,
    ids,
    checked,
    index,
    pick,
    all,
    clearChecks: () => {
      includeFocus.current = false
      set([])
    },
  }
}
