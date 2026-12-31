import { useState } from 'react'
import { empty, type Workspace } from './model'
import { keepValidPins } from './matches'

export interface Timeline {
  past: Workspace[]
  present: Workspace
  future: Workspace[]
}
export interface History extends Timeline {
  draft?: Timeline
}
export const fresh = (): History => ({ past: [], present: empty(), future: [] })
export type Change = Workspace | ((w: Workspace) => Workspace)

// Immutable records share the same Blob across every undo/redo snapshot.
export function useHistory(initial: History) {
  const [saved, set] = useState(initial)
  const history = saved.draft || saved
  const update = (apply: (timeline: Timeline) => Timeline) =>
    set((s) => {
      if (!s.draft) return apply(s)
      return { ...s, draft: apply(s.draft) }
    })
  const commit = (change: Change) =>
    update((current) => {
      const { past, present } = current
      const next = keepValidPins(present, typeof change === 'function' ? change(present) : change)
      return present === next ? current : { past: [...past, present], present: next, future: [] }
    })
  const undo = () =>
    update((h) =>
      h.past.length
        ? {
            past: h.past.slice(0, -1),
            present: h.past.at(-1)!,
            future: [...h.future, h.present],
          }
        : h,
    )
  const redo = () =>
    update((h) =>
      h.future.length
        ? {
            past: [...h.past, h.present],
            present: h.future.at(-1)!,
            future: h.future.slice(0, -1),
          }
        : h,
    )
  const preview = (present: Workspace) =>
    set((s) => ({ ...s, draft: { past: [], present: keepValidPins(s.present, present), future: [] } }))
  const cancel = () => set((s) => ({ ...s, draft: undefined }))
  const approve = () =>
    set((s) => (s.draft ? { past: [...s.past, s.present], present: s.draft.present, future: [] } : s))
  return { saved, history, work: history.present, commit, undo, redo, preview, cancel, approve }
}
