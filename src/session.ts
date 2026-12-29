import type { Entry, Workspace } from './model'
import { fresh, type History } from './history'
import type { Scope } from './organize'
import { includeFiles } from './folders'
import type { Filter, Sort } from './FileList'

export interface View {
  ids: string[]
  focus?: string
  previous?: Pick<View, 'focus' | 'expanded' | 'scope' | 'query' | 'filter' | 'sort'>
  scope: Scope
  filter: Filter
  sort: Sort
  query: string
  expanded: string[]
  widths: [number, number]
}
export const defaultView = (): View => ({
  ids: [],
  focus: '',
  scope: {},
  filter: 'all',
  sort: 'added',
  query: '',
  expanded: [],
  widths: [0, 0],
})

// Earlier sessions stored their missing-solution view in the format dropdown.
function restoreFilter(view: Pick<View, 'scope' | 'filter'>) {
  const previous: string = view.filter
  if (previous === 'missing' || previous === 'missingExam') {
    view.scope = { ...view.scope, type: undefined, missing: previous === 'missing' ? 'td' : 'exam' }
    view.filter = 'all'
  }
}

type Meta = Omit<Entry, 'blob'>
type Snapshot = Omit<Workspace, 'files'> & { files: Meta[] }
interface TimelineData {
  past: Snapshot[]
  present: Snapshot
  future: Snapshot[]
}

interface Saved extends TimelineData {
  draft?: TimelineData
}
// A file's bytes are written once. Snapshots reuse unchanged metadata too.
function pack(history: History) {
  const blobs = new Map<string, Blob>()
  const records = new Map<Entry, Meta>()
  function snapshot(w: Workspace): Snapshot {
    return {
      ...w,
      files: w.files.map((file) => {
        let meta = records.get(file)
        if (!meta) {
          const { blob, ...fields } = file
          blobs.set(file.id, blob)
          meta = fields
          records.set(file, meta)
        }
        return meta
      }),
    }
  }
  const state: Saved = {
    past: history.past.map(snapshot),
    present: snapshot(history.present),
    future: history.future.map(snapshot),
    draft: history.draft && {
      past: history.draft.past.map(snapshot),
      present: snapshot(history.draft.present),
      future: history.draft.future.map(snapshot),
    },
  }
  return { state, blobs }
}

function unpack(data: Saved, blobs: Map<string, Blob>): History {
  const records = new Map<Meta, Entry>()
  const importedIds = new Map<string, string>()
  function snapshot(w: Snapshot): Workspace {
    const restored = {
      ...w,
      files: w.files.map((meta) => {
        let file = records.get(meta)
        if (!file) {
          const blob = blobs.get(meta.id)
          if (!blob) throw Error()
          file = { ...meta, blob }
          records.set(meta, file)
        }
        return file
      }),
    }
    // Older releases stored the full original path but had no explorer.
    if (w.folders || !restored.files.some((f) => !f.course && f.path.includes('/'))) return restored
    const nested = restored.files.filter((f) => !f.course && f.path.includes('/'))
    const migrated = includeFiles({ ...restored, files: [] }, nested, importedIds)
    const byId = new Map(migrated.files.map((f) => [f.id, f]))
    return { ...restored, folders: migrated.folders, files: restored.files.map((f) => byId.get(f.id) || f) }
  }
  return {
    past: data.past.map(snapshot),
    present: snapshot(data.present),
    future: data.future.map(snapshot),
    draft: data.draft && {
      past: data.draft.past.map(snapshot),
      present: snapshot(data.draft.present),
      future: data.draft.future.map(snapshot),
    },
  }
}

function done(tx: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error)
  })
}

export class Session {
  private db: IDBDatabase
  private revision = 0
  private ids = new Set<string>()
  private saved?: History
  conflict = false
  constructor(db: IDBDatabase) {
    this.db = db
  }

  async read() {
    const tx = this.db.transaction(['state', 'blobs'])
    const state = tx.objectStore('state')
    const revision = state.get('revision')
    const view = state.get('view')
    const history = state.get('history')
    const blobs = tx.objectStore('blobs')
    const keys = blobs.getAllKeys()
    const values = blobs.getAll()
    await done(tx)
    this.revision = revision.result || 0
    const contents = new Map<string, Blob>(keys.result.map((k, i) => [String(k), values.result[i]]))
    this.ids = new Set(contents.keys())
    this.saved = history.result ? unpack(history.result, contents) : fresh()
    const restored = (view.result as View) || defaultView()
    restoreFilter(restored)
    if (restored.previous) restoreFilter(restored.previous)
    return { history: this.saved, view: restored, store: this }
  }

  // IndexedDB serializes these transactions. Never let a stale tab overwrite another tab's edits.
  async write(update: { history: History; view: View } | null) {
    const tx = this.db.transaction(['state', 'blobs'], 'readwrite')
    const state = tx.objectStore('state')
    const blobs = tx.objectStore('blobs')
    const version = state.get('revision')
    let nextIds = this.ids
    version.onsuccess = () => {
      if ((version.result || 0) !== this.revision) {
        this.conflict = true
        tx.abort()
        return
      }
      nextIds = this.ids
      if (!update) {
        blobs.clear()
        state.clear()
        nextIds = new Set()
      } else {
        if (this.saved !== update.history) {
          const packed = pack(update.history)
          for (const [id, blob] of packed.blobs) if (!this.ids.has(id)) blobs.put(blob, id)
          for (const id of this.ids) if (!packed.blobs.has(id)) blobs.delete(id)
          nextIds = new Set(packed.blobs.keys())
          state.put(packed.state, 'history')
        }
        state.put(update.view, 'view')
      }
      state.put(this.revision + 1, 'revision')
    }
    await done(tx)
    this.ids = nextIds
    this.saved = update?.history
    this.revision++
  }
}

export interface Initial {
  history: History
  view: View
  store?: Session
}

export async function openSession(): Promise<Initial> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('coursefold', 1)
    req.onupgradeneeded = () => {
      req.result.createObjectStore('state')
      req.result.createObjectStore('blobs')
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = req.onblocked = () => reject()
  })
  db.onversionchange = () => db.close()
  return new Session(db).read()
}
