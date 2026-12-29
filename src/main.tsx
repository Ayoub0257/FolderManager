import { useMemo, useRef, useState, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { ExportDialog } from './Export'
import { fresh, useHistory } from './history'
import { defaultView, openSession, type Initial } from './session'
import { SessionControls } from './SessionControls'
import { Shortcuts } from './Shortcuts'
import { MergeDialog } from './MergeDialog'
import { copies, fingerprint, promoteFirst, visibility } from './duplicates'
import { DuplicateTools } from './DuplicateTools'
import { Batch, LinkSolution } from './Rename'
import { FolderDialog, GroupExtension, type FolderEdit } from './FolderDialogs'
import { hierarchy, locationOf, folderError, includeFiles, relocate } from './folders'
import { organizeByName } from './auto'
import { useSelection } from './selection'
import {
  ChevronDown,
  FolderTree,
  WandSparkles,
  Sun,
  Moon,
  FolderCheck,
  Check,
  Download,
  Eye,
  EyeOff,
  Combine,
  Keyboard,
  Undo2,
  Redo2,
  Trash2,
  Ellipsis,
  Link2,
  Pencil,
  ListOrdered,
  Files,
  FolderInput,
  FolderOpen,
  HardDrive,
  Plus,
  ShieldCheck,
  X,
} from 'lucide-react'
import { Tree, type Setup } from './Tree'
import { changeFiles, solutionIds, folderName, inScope, move, type Destination, type Scope } from './organize'
import { SetupDialog, MoveDialog } from './Setup'
import { fileSize, key, kind, newName, type Entry, type Workspace } from './model'
import { dropped, picked, readFiles, type Source } from './import'
import { sizeLabel, t } from './text'
import { Columns, Menu, Tool } from './UI'
import { FileList, Toolbar, type Filter, type Sort } from './FileList'
import { FolderArt } from './FolderArt'
import { Preview } from './Preview'
import './style.css'
import './workspace.css'

function App({ initial, clear }: { initial: Initial; clear: () => void }) {
  const { view, store } = initial
  const [expanded, toggle] = useState(view.expanded)
  const [widths, remember] = useState(view.widths)
  const {
    work,
    saved,
    history,
    commit,
    undo,
    redo,
    preview: beginDraft,
    approve,
    cancel,
  } = useHistory(initial.history)
  const draft = !!saved.draft
  const [theme, setTheme] = useState(document.documentElement.dataset.theme || 'dark')
  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark'
    document.documentElement.dataset.theme = next
    setTheme(next)
    try {
      localStorage.setItem('coursefold-theme', next)
    } catch {
      /* In-memory theme still works. */
    }
  }
  const [folderEdit, editFolder] = useState<FolderEdit>()
  const [grouping, group] = useState(false)
  const [linkFile, linkTo] = useState<Entry>()
  function link(file?: Entry) {
    linkTo(file)
    setRename('link')
  }
  const [shortcuts, setShortcuts] = useState(false)
  const [scope, setScope] = useState<Scope>(view.scope)
  const [edit, setup] = useState<Setup>()
  const [editing, setEditing] = useState('')
  const [rename, setRename] = useState<'batch' | 'link'>()
  const [exporting, setExporting] = useState(false)
  const [merging, setMerging] = useState<'selection' | 'pdfs'>()
  const [moving, setMoving] = useState(false)
  const [query, setQuery] = useState(view.query)
  const [sort, setSort] = useState<Sort>(view.sort)
  const [filter, setFilter] = useState<Filter>(view.filter)
  const [previous, rememberView] = useState(view.previous)
  const { focus, preview, ids, checked, index, pick, all, clearChecks } = useSelection(view, work.files)
  const savedView = useMemo(
    () => ({ ids, focus, expanded, widths, scope, query, sort, filter, previous }),
    [ids, focus, expanded, widths, scope, query, sort, filter, previous],
  )
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [over, setOver] = useState(false)
  const filesInput = useRef<HTMLInputElement>(null)
  const folderInput = useRef<HTMLInputElement>(null)

  const tree = useMemo(() => hierarchy(work), [work])
  const duplicates = useMemo(() => copies(work.files), [work.files])
  const visibleWork = useMemo(() => ({ ...work, files: work.files.filter((f) => !f.hidden) }), [work])
  const linked = useMemo(() => solutionIds(visibleWork.files), [visibleWork])
  const extra = useMemo(() => work.files.filter((f) => duplicates.has(f.id)), [work.files, duplicates])
  const viewed = useMemo(() => {
    const q = key(query.trim())
    const source =
      scope.special === 'duplicates'
        ? extra
        : scope.special === 'selection'
          ? checked.map((id) => index.get(id)!)
          : visibleWork.files
    const result = source.filter(
      (f) =>
        (scope.folder ? tree.within(locationOf(f), scope.folder) : inScope(f, scope)) &&
        (filter === 'all' ||
          kind(f) === filter ||
          (filter === 'missing' && f.type === 'td' && !linked.has(f.id)) ||
          (filter === 'missingExam' && f.type === 'exam' && !linked.has(f.id))) &&
        (!q || key(f.path).includes(q) || key(newName(f)).includes(q)),
    )
    if (sort === 'size') result.sort((a, b) => b.blob.size - a.blob.size)
    else if (sort !== 'added')
      result.sort((a, b) =>
        (sort === 'name' ? a.name : newName(a)).localeCompare(
          sort === 'name' ? b.name : newName(b),
          undefined,
          { numeric: true },
        ),
      )
    return result
  }, [extra, visibleWork, scope, query, sort, filter, linked, tree, ids])
  const map = new Map(viewed.map((f) => [f.id, f]))
  const active = map.get(focus)
  const selection = checked.length ? checked : active ? [active.id] : []
  const selectedFiles = selection.map((id) => index.get(id)!)
  const offscreen = checked.filter((id) => !map.has(id)).length
  const select = (id: string, ctrl = false, shift = false, box = false) => pick(viewed, id, ctrl, shift, box)
  function beginEdit(id: string) {
    preview(id)
    setEditing(id)
  }
  function renameFile(file: Entry, value: string) {
    commit((w) =>
      changeFiles(w, (f) =>
        f.id === file.id ? { ...f, stem: value.normalize('NFC'), linkedTo: undefined } : f,
      ),
    )
  }
  function finish(value?: string, advance = false) {
    const file = map.get(editing)
    if (file && value && file.stem !== value) renameFile(file, value)
    const next = file && viewed[viewed.indexOf(file) + 1]
    if (advance && next) beginEdit(next.id)
    else setEditing('')
  }
  function renamed(next: Workspace) {
    commit(next)
    setRename(undefined)
  }
  function reset(next: Scope = {}) {
    setEditing('')
    setScope(next)
    setQuery('')
    setFilter('all')
  }
  function onMove(items: string[], dest: Destination) {
    if (items.length) commit((w) => move(w, items, dest))
  }
  function moveFolder(id: string, parent: string | null) {
    const node = tree.nodes.get(id)
    if (!node || node.parent === parent) return
    const issue = folderError(tree, node.name, parent, id)
    if (issue) {
      setError(issue)
      return
    }
    commit(relocate(work, node, parent))
    toggle([...new Set([...expanded, ...tree.lineage(parent).map((n) => n.id)])])
  }
  function saveFolder(next: Workspace, id: string) {
    commit(next)
    const chain = hierarchy(next).lineage(id)
    toggle([...new Set([...expanded, ...chain.map((n) => n.id)])])
    editFolder(undefined)
    if (grouping) reset({ folder: id })
    group(false)
  }
  function organize() {
    const next = organizeByName(work)
    const planned = hierarchy(next)
    rememberView({ focus, expanded, scope, query, filter, sort })
    beginDraft(next)
    reset()
    toggle(
      planned.sorted
        .filter((n) => planned.counts.has(n.id) && (planned.direct.get(n.id)?.length || 0) < 80)
        .map((n) => n.id),
    )
  }
  function cancelPreview() {
    cancel()
    reset()
    if (previous) {
      preview(previous.focus || '')
      toggle(previous.expanded)
      setScope(previous.scope)
      setFilter(previous.filter)
      setQuery(previous.query)
      setSort(previous.sort)
    }
    rememberView(undefined)
  }
  useEffect(() => {
    if (!checked.length && scope.special === 'selection') reset()
  }, [scope.special, checked.length])
  function openFile(file: Entry, ctrl: boolean, shift: boolean) {
    if (!map.has(file.id)) reset({ folder: locationOf(file) })
    pick(map.has(file.id) ? viewed : visibleWork.files, file.id, ctrl, shift)
  }
  function goBack(forward = false) {
    const next = (forward ? history.future : history.past).at(-1)
    if (!next) return
    if (
      (scope.folder && !hierarchy(next).nodes.has(scope.folder)) ||
      (scope.course && !next.courses.some((c) => c.id === scope.course)) ||
      (scope.type && !next.types.includes(scope.type))
    )
      reset()
    setEditing('')
    if (forward) redo()
    else undo()
  }
  function merged(file: Entry, keep: boolean, sources: Entry[]) {
    const consumed = new Set(sources.map((f) => f.id))
    const files = keep ? work.files : work.files.filter((f) => !consumed.has(f.id))
    commit(promoteFirst(changeFiles({ ...work, files: [...files, file] }, (f) => f)))
    reset()
    preview(file.id)
    setMerging(undefined)
  }
  function removeSelected() {
    const keep = work.files.filter((f) => !selection.includes(f.id))
    commit(promoteFirst(changeFiles({ ...work, files: keep }, (f) => f)))
  }
  function hideCopies(items: string[], hidden: boolean) {
    const targets = items.filter((id) => duplicates.has(id))
    if (targets.length) commit(visibility(work, targets, hidden))
  }
  useEffect(() => {
    function handle(e: KeyboardEvent) {
      if (
        e.target instanceof HTMLElement &&
        (e.target.matches('input:not([type=checkbox]), textarea, select') || e.target.isContentEditable)
      )
        return
      if (document.querySelector('dialog[open], .preview.full') || busy || e.isComposing) return
      const ctrl = e.ctrlKey || e.metaKey
      if (ctrl && ['z', 'y'].includes(e.key.toLowerCase())) {
        e.preventDefault()
        goBack(e.key.toLowerCase() === 'y' || e.shiftKey)
      } else if (ctrl && e.key.toLowerCase() === 'a') {
        e.preventDefault()
        all(viewed)
      } else if (!e.ctrlKey && !e.altKey && !e.metaKey && /^[1-9]$/.test(e.key) && selection.length) {
        const c = work.courses[Number(e.key) - 1]
        if (c) {
          e.preventDefault()
          onMove(selection, { course: c.id })
        }
      } else if (e.key === 'F2' && selection.length) {
        e.preventDefault()
        if (selection.length > 1) setRename('batch')
        else {
          if (!map.has(selection[0])) reset()
          beginEdit(selection[0])
        }
      } else if (e.key === '/') {
        e.preventDefault()
        document.getElementById('search')?.focus()
      }
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  })

  async function load(sources?: Source[] | Promise<Source[]>) {
    if (busy || draft) return
    if (!crypto.subtle || !crypto.randomUUID) {
      setError(t.secure)
      return
    }
    setBusy(t.loading)
    setError('')
    try {
      let added: Entry[]
      if (sources) {
        const incoming = await sources
        added = await readFiles(incoming, (n) => setBusy(t.loading + ' ' + n + ' / ' + incoming.length))
        if (added.length < incoming.length) setError(t.readError)
      } else added = await Promise.all((await (await import('./samples')).samples()).map(fingerprint))
      if (added.length) {
        const next = includeFiles(work, added)
        commit(next)
        reset()
        preview(added[0].id)
        const first = next.files.find((f) => f.id === added[0].id)!
        const chain = hierarchy(next).lineage(locationOf(first))
        if (added.length < 80 || first.folder) toggle([...new Set([...expanded, ...chain.map((n) => n.id)])])
      }
    } catch {
      setError(t.readError)
    } finally {
      setBusy('')
    }
  }
  const choose = () => filesInput.current?.click()
  const folder = () => folderInput.current?.click()
  const input = (dir: boolean) => (
    <input
      type="file"
      hidden
      multiple
      ref={dir ? folderInput : filesInput}
      {...(dir ? { webkitdirectory: '' } : {})}
      onChange={(e) => {
        if (e.target.files?.length) void load(picked(e.target.files))
        e.target.value = ''
      }}
    />
  )
  const others = draft ? tree.children.get(null)?.find((n) => key(n.name) === 'others') : undefined
  const total = visibleWork.files.length
  const dupeItems = selection.filter((id) => duplicates.has(id))
  const actions = selection.length ? (
    <div className="actions">
      {checked.length ? (
        <>
          <button
            className="picked-count"
            aria-label={t.showSelected}
            onClick={() => reset({ special: 'selection' })}
            title={t.showSelected}
          >
            <strong>{t.selected(checked.length)}</strong>
            {offscreen > 0 && <small>{t.offscreen(offscreen)}</small>}
          </button>
          <button
            className="clear-picks"
            title={t.clearChoice}
            aria-label={t.clearChoice}
            onClick={() => {
              clearChecks()
              if (scope.special === 'selection') reset()
            }}
          >
            <X size={13} />
            {t.clearShort}
          </button>
        </>
      ) : (
        <bdi className="truncate muted">{newName(selectedFiles[0])}</bdi>
      )}
      <div className="grow" />
      <button className="btn small" onClick={() => setMoving(true)}>
        <FolderInput />
        {t.move}
      </button>
      {selection.length === 1 ? (
        <button
          className="btn small"
          onClick={() => {
            if (!map.has(selection[0])) reset()
            beginEdit(selection[0])
          }}
        >
          <Pencil />
          {t.rename}
        </button>
      ) : (
        <button className="btn small" onClick={() => setRename('batch')}>
          <ListOrdered />
          {t.batch}
        </button>
      )}
      {selection.length > 1 && (
        <button
          className="btn small"
          title={t.supported}
          disabled={selection.some((id) => kind(index.get(id)!) === 'other')}
          onClick={() => setMerging('selection')}
        >
          <Combine />
          {t.merge}
        </button>
      )}
      <Menu
        className="tool"
        label={t.options}
        align="up"
        items={[
          ...(selection.length === 1
            ? [{ label: t.batch, icon: <ListOrdered />, action: () => setRename('batch') }]
            : []),
          ...(dupeItems.some((id) => !index.get(id)?.hidden)
            ? [{ label: t.hide, icon: <EyeOff />, action: () => hideCopies(dupeItems, true) }]
            : []),
          ...(dupeItems.some((id) => index.get(id)?.hidden)
            ? [{ label: t.restore, icon: <Eye />, action: () => hideCopies(dupeItems, false) }]
            : []),
          { label: t.removeFiles, icon: <Trash2 />, action: removeSelected, danger: true },
        ]}
      >
        <Ellipsis />
      </Menu>
    </div>
  ) : null
  const left = (
    <Tree
      expanded={expanded}
      toggle={toggle}
      work={visibleWork}
      duplicates={extra.length}
      {...{ scope, setup, onMove, editFolder, moveFolder, tree, checked, focus, openFile, renameFile, draft }}
      navigate={reset}
    />
  )
  const middle = (
    <section className="center">
      <div className="center-head">
        <div className="row list-heading">
          <h1>
            <bdi className="truncate">
              {scope.special === 'duplicates'
                ? t.duplicates
                : scope.special === 'selection'
                  ? t.scopeSelection
                  : scope.folder
                    ? tree.path(scope.folder)
                    : folderName(work, scope)}
            </bdi>
            <span className="badge">{viewed.length}</span>
          </h1>
          {!!total && (
            <div className="cluster">
              <button onClick={() => link(checked.length === 1 ? selectedFiles[0] : active)}>
                <Link2 size={16} />
                {t.link}
              </button>
              <button
                onClick={() =>
                  setMerging(
                    checked.length >= 2 && selectedFiles.every((f) => kind(f) === 'pdf')
                      ? 'selection'
                      : 'pdfs',
                  )
                }
              >
                <Combine size={16} />
                {t.mergePdfs}
              </button>
            </div>
          )}
        </div>
        <Toolbar {...{ query, setQuery, filter, setFilter, sort, setSort }} />
      </div>
      {scope.special === 'duplicates' && extra.length > 0 && (
        <DuplicateTools files={extra} set={hideCopies} />
      )}
      {total || draft ? (
        <FileList
          emptyState={
            query || filter !== 'all' ? 'filter' : scope.special === 'duplicates' ? 'copies' : 'folder'
          }
          files={viewed}
          selection={checked}
          {...{ work, select, duplicates, linked, editing, beginEdit, finish, tree, focus, link }}
          reset={() => reset()}
          all={() => all(viewed, true)}
        />
      ) : (
        <div className="welcome">
          <div className="drop">
            <FolderArt />
            <h2>{t.drop}</h2>
            <p>{t.formats}</p>
            <div className="choices">
              <button className="btn primary" onClick={choose}>
                <Files />
                {t.chooseFiles}
              </button>
              <button className="btn" onClick={folder}>
                <FolderOpen />
                {t.chooseFolder}
              </button>
            </div>
          </div>
          <div className="sample">
            {t.sampleHint}{' '}
            <button className="link" onClick={() => load()}>
              {t.sample}
            </button>
          </div>
        </div>
      )}
      {actions}
    </section>
  )
  const rotate = () =>
    commit((w) => ({
      ...w,
      files: w.files.map((f) => (f === active ? { ...f, rotation: (f.rotation + 90) % 360 } : f)),
    }))
  return (
    <div
      className="app"
      spellCheck={false}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) {
          e.preventDefault()
          if (!draft) setOver(true)
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        if (!draft && e.dataTransfer.types.includes('Files')) void load(dropped(e.dataTransfer))
      }}
    >
      <header>
        <div className="brand">
          <img src="./mark.svg" alt="" />
          {t.brand}
        </div>
        <span className="local" title={t.private}>
          <ShieldCheck />
          {t.local}
        </span>
        <div className="grow" />
        <Tool label={theme === 'dark' ? t.light : t.dark} onClick={toggleTheme}>
          {theme === 'dark' ? <Sun /> : <Moon />}
        </Tool>
        <i className="divider" />
        <div className="cluster">
          <Tool label={t.undo} onClick={() => goBack()} disabled={!history.past.length}>
            <Undo2 />
          </Tool>
          <Tool label={t.redo} onClick={() => goBack(true)} disabled={!history.future.length}>
            <Redo2 />
          </Tool>
        </div>
        <i className="divider" />
        {input(false)}
        {input(true)}
        {!draft && (
          <Menu
            label={t.addFiles}
            items={[
              { label: t.chooseFiles, icon: <Files />, action: choose },
              { label: t.chooseFolder, icon: <FolderOpen />, action: folder },
            ]}
          >
            <Plus />
            {t.addFiles}
            <ChevronDown size={15} />
          </Menu>
        )}
        <button className="btn" disabled={!total} onClick={() => group(true)}>
          <FolderTree />
          {t.byExtension}
        </button>
        {!draft && (
          <button className="btn auto" disabled={!total} onClick={organize}>
            <WandSparkles />
            {t.auto}
          </button>
        )}
        {!draft && (
          <button className="btn primary" disabled={!total} onClick={() => setExporting(true)}>
            <Download />
            {t.export}
          </button>
        )}
      </header>
      {draft && (
        <div className="draft-bar">
          <FolderCheck size={22} />
          <div>
            <strong>{t.proposed}</strong>
            <p>{t.previewInfo}</p>
          </div>
          <div className="grow" />
          {others && !!tree.counts.get(others.id) && (
            <button className="link" onClick={() => reset({ folder: others.id })}>
              {t.reviewCount(tree.counts.get(others.id)!)}
            </button>
          )}
          <button className="btn" onClick={cancelPreview}>
            {t.cancelDraft}
          </button>
          <button
            className="btn primary"
            disabled={!total}
            onClick={() => {
              approve()
              rememberView(undefined)
              setExporting(true)
            }}
          >
            <Check />
            {t.approve}
          </button>
        </div>
      )}
      <Columns
        initial={view.widths}
        remember={remember}
        left={left}
        center={middle}
        right={<Preview file={active} rotate={rotate} />}
      />
      <footer>
        <HardDrive />
        {t.count(total)}
        <span>·</span>
        {sizeLabel(fileSize(visibleWork.files))}
        <div className="grow" />
        <SessionControls store={store} history={saved} view={savedView} reset={clear} />
        <i className="divider" />
        <button className="tool shortcut" onClick={() => setShortcuts(true)}>
          <Keyboard />
          {t.shortcuts}
        </button>
      </footer>
      {shortcuts && <Shortcuts close={() => setShortcuts(false)} />}
      {edit && (
        <SetupDialog
          {...{ work, edit }}
          close={() => setup(undefined)}
          save={(next) => {
            commit(next)
            if (
              edit.kind === 'delete' &&
              (scope.course === edit.course.id || (scope.folder && !hierarchy(next).nodes.has(scope.folder)))
            )
              reset()
            setup(undefined)
          }}
        />
      )}
      {rename === 'batch' && !edit && (
        <Batch
          work={work}
          files={selectedFiles}
          save={renamed}
          close={() => setRename(undefined)}
          addCourse={() => setup({ kind: 'add' })}
        />
      )}
      {rename === 'link' && (
        <LinkSolution
          work={work}
          file={linkFile}
          checked={checked.length === 2 && (!linkFile || checked.includes(linkFile.id)) ? selectedFiles : []}
          save={renamed}
          close={() => setRename(undefined)}
        />
      )}
      {folderEdit && (
        <FolderDialog edit={folderEdit} work={work} close={() => editFolder(undefined)} save={saveFolder} />
      )}
      {grouping && (
        <GroupExtension current={scope.folder} work={work} close={() => group(false)} save={saveFolder} />
      )}
      {exporting && (
        <ExportDialog
          work={visibleWork}
          excluded={work.files.length - total}
          close={() => setExporting(false)}
        />
      )}
      {merging && (
        <MergeDialog
          files={merging === 'pdfs' ? visibleWork.files.filter((f) => kind(f) === 'pdf') : selectedFiles}
          pick={merging === 'pdfs'}
          close={() => setMerging(undefined)}
          save={merged}
        />
      )}
      {moving && (
        <MoveDialog work={work} close={() => setMoving(false)} apply={(dest) => onMove(selection, dest)} />
      )}
      {over && (
        <div className="overlay drag-overlay">
          <FolderOpen size={42} />
          {t.dropActive}
        </div>
      )}
      {busy && (
        <div className="overlay">
          <div className="loader" />
          {busy}
        </div>
      )}
      {error && (
        <div role="alert" className="toast">
          {error}
          <Tool label={t.close} onClick={() => setError('')}>
            <X />
          </Tool>
        </div>
      )}
    </div>
  )
}

function Root() {
  const [initial, boot] = useState<Initial>()
  const [version, remount] = useState(0)
  useEffect(() => {
    openSession()
      .then(boot)
      .catch(() => boot({ history: fresh(), view: defaultView() }))
  }, [])
  if (!initial)
    return (
      <div className="overlay">
        <div className="loader" />
      </div>
    )
  return (
    <App
      key={version}
      initial={initial}
      clear={() => {
        boot({ history: fresh(), view: defaultView(), store: initial.store })
        remount(version + 1)
      }}
    />
  )
}

try {
  if (localStorage.getItem('coursefold-theme') === 'light') document.documentElement.dataset.theme = 'light'
} catch {
  /* Use dark mode without storage. */
}
document.title = t.title
createRoot(document.getElementById('root')!).render(<Root />)
