import { useMemo, useState } from 'react'
import { FolderInput, FolderPlus } from 'lucide-react'
import {
  hierarchy,
  folderError,
  storeFolder,
  mergeTarget,
  loose,
  type Branch,
  type Hierarchy,
} from './folders'
import { key, type Workspace } from './model'
import { move, validName } from './organize'
import { Dialog } from './UI'
import { t } from './text'

export type FolderEdit = { kind: 'create'; parent: string | null } | { kind: 'rename' | 'move'; node: Branch }
type Props = { work: Workspace; close: () => void; save: (next: Workspace, folder: string) => void }

export function NewTextFile({
  location,
  close,
  create,
}: {
  location: string
  close: () => void
  create: (file: File) => void
}) {
  const [name, setName] = useState('')
  const [body, setBody] = useState('')
  const stem = name
    .trimStart()
    .normalize('NFC')
    .replace(/\.txt$/i, '')
  const valid = validName(stem) && stem.length <= 251
  return (
    <Dialog title={t.textFile} close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (valid) create(new File([body], stem + '.txt', { type: 'text/plain;charset=utf-8' }))
        }}
      >
        <p>
          {t.destination} · <bdi>{location}</bdi>
        </p>
        <label>
          {t.fileName}
          <div className="editor">
            <input
              data-focus
              aria-label={t.fileName}
              dir="auto"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            {!/\.txt$/i.test(name) && <span>.txt</span>}
          </div>
          {name && !valid && <small className="danger">{t.invalid}</small>}
        </label>
        <label>
          {t.contents}
          <textarea rows={5} dir="auto" value={body} onChange={(e) => setBody(e.target.value)} />
        </label>
        <div className="end">
          <button className="btn" type="button" onClick={close}>
            {t.cancel}
          </button>
          <button className="btn primary" disabled={!valid}>
            {t.createFile}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
export function FolderSelect({
  tree,
  value,
  change,
  exclude,
  allowRoot = false,
  label = t.destination,
}: {
  tree: Hierarchy
  value: string
  change: (id: string) => void
  exclude?: string
  allowRoot?: boolean
  label?: string
}) {
  return (
    <label>
      {label}
      <select aria-label={label} value={value} onChange={(e) => change(e.target.value)}>
        <option value="">{allowRoot ? t.top : t.existing}</option>
        {tree.sorted
          .filter((n) => !exclude || !tree.within(n.id, exclude))
          .map((n) => (
            <option value={n.id} key={n.id}>
              {tree.displayPath(n.id)}
            </option>
          ))}
      </select>
    </label>
  )
}

export function FolderDialog({
  work,
  edit,
  save,
  close,
  moveFolder,
}: Props & {
  edit: FolderEdit
  moveFolder: (id: string, parent: string | null) => void
}) {
  const tree = useMemo(() => hierarchy(work), [work])
  const node = edit.kind === 'create' ? null : edit.node
  const [name, set] = useState(node?.name || '')
  const [parent, change] = useState((edit.kind === 'create' ? edit.parent : edit.node.parent) || '')
  const clean = name.trimStart().normalize('NFC')
  const error = folderError(tree, clean, parent || null, node?.id)
  const target = edit.kind === 'move' && mergeTarget(tree, edit.node.id, parent)
  const title = edit.kind === 'create' ? t.newFolder : edit.kind === 'move' ? t.moveFolder : t.renameFolder
  return (
    <Dialog title={title} close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (error) return
          if (edit.kind === 'move') {
            moveFolder(edit.node.id, parent || null)
            close()
            return
          }
          const id = node?.id || crypto.randomUUID()
          save(storeFolder(work, { id, name: clean, parent: parent || null }), id)
        }}
      >
        {edit.kind !== 'move' && (
          <label>
            {t.folderName}
            <input
              data-focus
              dir="auto"
              value={name}
              onFocus={(e) => e.target.select()}
              onChange={(e) => set(e.target.value)}
            />
          </label>
        )}
        {edit.kind !== 'rename' && (
          <FolderSelect
            tree={tree}
            value={parent}
            change={change}
            exclude={node?.id}
            allowRoot
            label={t.parent}
          />
        )}
        {target && <p>{t.mergeCourseHint(name, target.name)}</p>}
        {name && error && <p className="danger">{error}</p>}
        <div className="end">
          <button type="button" className="btn" onClick={close}>
            {t.cancel}
          </button>
          <button className="btn primary" disabled={!!error}>
            {target ? t.mergeCourses : edit.kind === 'move' ? t.move : t.save}
          </button>
        </div>
      </form>
    </Dialog>
  )
}

export function GroupExtension({ work, save, close, current }: Props & { current?: string }) {
  const tree = useMemo(() => hierarchy(work), [work])
  const groups = useMemo(() => {
    const groups = new Map<string, string[]>()
    for (const f of work.files)
      if (!f.hidden && !f.deferred) {
        const ext = key(f.ext)
        const ids = groups.get(ext) || []
        ids.push(f.id)
        groups.set(ext, ids)
      }
    return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b))
  }, [work])
  const [ext, pick] = useState(groups[0][0])
  const [creating, create] = useState(!tree.sorted.some((n) => n.id !== loose))
  const [parent, choose] = useState(current || '')
  const [name, set] = useState<string>()
  const suggested = ext.slice(1).toUpperCase() || t.noExtension
  const clean = (name ?? suggested).trimStart().normalize('NFC')
  const error = creating ? folderError(tree, clean, parent || null) : ''
  const ids = groups.find(([k]) => k === ext)![1]
  return (
    <Dialog title={t.byExtension} close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (error || (!creating && !parent)) return
          const folder = creating ? crypto.randomUUID() : parent
          const next = creating
            ? storeFolder(work, { id: folder, name: clean, parent: parent || null })
            : work
          const dest = creating ? hierarchy(next).destination(folder, true) : tree.destination(folder, true)
          save(move(next, ids, dest), folder)
        }}
      >
        <label>
          {t.extension}
          <select aria-label={t.extension} value={ext} onChange={(e) => pick(e.target.value)}>
            {groups.map(([extension, items]) => (
              <option key={extension} value={extension}>
                {extension || t.noExtension} ({items.length})
              </option>
            ))}
          </select>
        </label>
        <p>{t.extensionInfo}</p>
        <div className="switcher">
          <button type="button" className={!creating ? 'on' : ''} onClick={() => create(false)}>
            <FolderInput />
            {t.existing}
          </button>
          <button type="button" className={creating ? 'on' : ''} onClick={() => create(true)}>
            <FolderPlus />
            {t.newFolder}
          </button>
        </div>
        <FolderSelect
          tree={tree}
          value={parent}
          change={choose}
          allowRoot={creating}
          label={creating ? t.parent : t.destination}
        />
        {creating && (
          <label>
            {t.folderName}
            <input dir="auto" value={name ?? suggested} onChange={(e) => set(e.target.value)} />
          </label>
        )}
        {creating && error && <p className="danger">{error}</p>}
        <div className="end">
          <button className="btn" type="button" onClick={close}>
            {t.cancel}
          </button>
          <button className="btn primary" disabled={!!error || (!creating && !parent)}>
            {t.moveCount(ids.length)}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
