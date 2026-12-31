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
import { FolderDialog, GroupExtension, NewTextFile, type FolderEdit } from './FolderDialogs'
import {
  hierarchy,
  locationOf,
  folderError,
  includeFiles,
  mergeTarget,
  relocate,
  removeCourse,
  typeId,
} from './folders'
import { fileType, organizeByName, setFileType } from './auto'
import { matchFile, opposite, togglePin, type MatchFile } from './matches'
import { MatchDialog, ReviewPanel } from './ReviewPanel'
import { trayDrag } from './drag'
import { useSelection } from './selection'
import {
  ChevronDown,
  ArrowLeft,
  CircleHelp,
  Clock3,
  Folder,
  FolderTree,
  Languages,
  Wrench,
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
  X,
} from 'lucide-react'
import { Tree, type Setup } from './Tree'
import {
  changeFiles,
  solutionIds,
  folderName,
  inScope,
  linkSolution,
  validSolution,
  setDeferred,
  move,
  type Destination,
  type Scope,
} from './organize'
import { SetupDialog, MoveDialog } from './Setup'
import { empty, fileSize, key, kind, newName, type Entry, type Workspace } from './model'
import { dropped, picked, readFiles, type Source } from './import'
import { changeLanguage, language, sizeLabel, t } from './text'
import { Columns, Menu, Tool, type Panel } from './UI'
import { FileList, Toolbar, TypeMenu, type Filter, type Sort } from './FileList'
import { Welcome, Guide } from './Welcome'
import { Preview } from './Preview'
import './style.css'
import './workspace.css'
import './review.css'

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
  const [preparing, prepare] = useState(false)
  const [guide, showGuide] = useState(false)
  const [tip, showTip] = useState(!work.files.length)
  const [panel, setPanel] = useState<Panel>('files')
  const [locale, setLocale] = useState(language)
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
  const [writing, writeText] = useState(false)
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
  const [moving, setMoving] = useState<string[]>()
  const [matching, match] = useState<MatchFile>()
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
  const importTarget = useRef<string | undefined>(undefined)
  const folderInput = useRef<HTMLInputElement>(null)

  const tree = useMemo(() => hierarchy(work), [work])
  const labels = useMemo(() => new Map(work.files.map((f) => [f.id, fileType(f, work)])), [work])
  const duplicates = useMemo(() => copies(work.files), [work.files])
  const exportWork = useMemo(() => ({ ...work, files: work.files.filter((f) => !f.hidden) }), [work])
  const visibleWork = useMemo(
    () => ({ ...work, files: exportWork.files.filter((f) => !f.deferred) }),
    [exportWork],
  )
  const deferred = exportWork.files.filter((f) => f.deferred)
  const linked = useMemo(() => solutionIds(exportWork.files), [exportWork])
  const pins = (work.pins || []).flatMap((id) => {
    const file = index.get(id)
    return (file && matchFile(work, file, linked)) || []
  })
  const extra = useMemo(
    () => work.files.filter((f) => !f.deferred && duplicates.has(f.id)),
    [work.files, duplicates],
  )
  const { viewed, counts } = useMemo(() => {
    const q = key(query.trim())
    const source =
      scope.special === 'duplicates'
        ? extra
        : scope.special === 'selection'
          ? checked.map((id) => index.get(id)!)
          : visibleWork.files
    const counts = new Map<string, number>()
    const result = source
      .filter(
        (f) =>
          (scope.folder ? tree.within(locationOf(f), scope.folder) : inScope(f, { course: scope.course })) &&
          (filter === 'all' || kind(f) === filter) &&
          (!q || key(f.path).includes(q) || key(newName(f)).includes(q)),
      )
      .filter((file) => {
        const type = labels.get(file.id)!
        counts.set(type, (counts.get(type) || 0) + 1)
        if (scope.missing) return file.type === scope.missing && !linked.has(file.id)
        return !scope.type || type === scope.type
      })
    if (sort === 'size') result.sort((a, b) => b.blob.size - a.blob.size)
    else if (sort !== 'added')
      result.sort((a, b) =>
        (sort === 'name' ? a.name : newName(a)).localeCompare(
          sort === 'name' ? b.name : newName(b),
          undefined,
          { numeric: true },
        ),
      )
    return { viewed: result, counts }
  }, [extra, visibleWork, scope, query, sort, filter, linked, tree, ids, labels])
  const map = new Map(viewed.map((f) => [f.id, f]))
  const active = map.get(focus)
  const displayed = active || deferred.find((f) => f.id === focus)
  const selection = checked.length ? checked : active ? [active.id] : []
  const selectedFiles = selection.map((id) => index.get(id)!)
  const offscreen = checked.filter((id) => !map.has(id)).length
  const select = (id: string, ctrl = false, shift = false, box = false) => pick(viewed, id, ctrl, shift, box)
  function beginEdit(id: string) {
    setPanel('files')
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
    setPanel('files')
    setRename(undefined)
  }
  function reset(next: Scope = {}) {
    setPanel('files')
    setEditing('')
    setScope(next)
    setQuery('')
    setFilter('all')
  }
  function openFolder(id: string) {
    toggle([...new Set([...expanded, ...tree.lineage(id).map((n) => n.id)])])
    reset({ folder: id })
  }
  function onMove(items: string[], dest: Destination) {
    if (items.length) commit((w) => move(w, items, dest))
  }
  const labelFiles = (items: string[], type?: string) => commit((w) => setFileType(w, items, type))
  const pin = (id: string) => commit((w) => togglePin(w, id))
  const defer = (items: string[]) => commit((w) => setDeferred(w, items, true))
  const restore = (id: string) => commit((w) => setDeferred(w, [id], false))
  function pair(id: string, target: MatchFile) {
    const file = index.get(id)
    const source = file && matchFile(work, file, linked)
    match(undefined)
    if (!source || !opposite(source, target) || !work.pins?.includes(target.file.id)) {
      setError(t.invalidMatch)
      return
    }
    const [question, answer] = source.type === 'solution' ? [target, source] : [source, target]
    if (!validSolution(question.file, answer.file)) {
      setError(t.invalid)
      return
    }
    commit((w) => linkSolution(w, question.file, answer.file, question.type))
  }
  function moveFolder(id: string, parent: string | null) {
    const node = tree.nodes.get(id)
    const target = mergeTarget(tree, id, parent)
    if (!node || id === parent || (!target && node.parent === parent)) return
    const issue = folderError(tree, node.name, parent, id)
    if (issue) {
      setError(issue)
      return
    }
    if (target) {
      commit(removeCourse(work, id, target.id))
      // If the user was browsing the source course, follow the equivalent folder.
      const current = scope.folder && tree.nodes.get(scope.folder)
      if (current && current.owner === id && current.type)
        setScope({ ...scope, folder: typeId(target.id, current.type) })
      else if (scope.folder === id) setScope({ ...scope, folder: target.id })
      else if (scope.course === id) setScope({ ...scope, course: target.id })
    } else commit(relocate(work, node, parent))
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
      planned.sorted.filter((n) => planned.counts.has(n.id) && planned.children.has(n.id)).map((n) => n.id),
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
    setPanel('files')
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
        setPanel('files')
        requestAnimationFrame(() => document.getElementById('search')?.focus())
      }
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  })

  async function load(sources?: Source[] | Promise<Source[]>, target?: string) {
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
        let next: Workspace = { ...includeFiles(work, added), sample: !sources && !history.past.length }
        if (target)
          next = move(
            next,
            added.map((f) => f.id),
            tree.destination(target, true),
          )
        commit(next)
        prepare(false)
        reset(target ? { folder: target } : {})
        preview(added[0].id)
        const first = next.files.find((f) => f.id === added[0].id)!
        const chain = hierarchy(next).lineage(locationOf(first))
        if (first.folder || target) toggle([...new Set([...expanded, ...chain.map((n) => n.id)])])
      }
    } catch {
      setError(t.readError)
    } finally {
      setBusy('')
    }
  }
  function chooseFiles(target?: string) {
    importTarget.current = target
    filesInput.current?.click()
  }
  const choose = () => chooseFiles()
  const folder = () => folderInput.current?.click()
  const input = (dir: boolean) => (
    <input
      type="file"
      hidden
      multiple
      ref={dir ? folderInput : filesInput}
      {...(dir ? { webkitdirectory: '' } : {})}
      onChange={(e) => {
        if (e.target.files?.length) void load(picked(e.target.files), dir ? undefined : importTarget.current)
        importTarget.current = undefined
        e.target.value = ''
      }}
    />
  )
  const others = draft ? tree.children.get(null)?.find((n) => key(n.name) === 'others') : undefined
  const total = exportWork.files.length
  const allDeferred = total > 0 && !visibleWork.files.length
  const canStart =
    !draft &&
    !work.files.length &&
    !work.courses.length &&
    !work.folders?.length &&
    work.types.length === empty().types.length
  const welcome = canStart && !preparing
  const parent = scope.folder && tree.nodes.get(scope.folder)?.parent
  const location =
    scope.special === 'duplicates'
      ? t.duplicates
      : scope.special === 'selection'
        ? t.scopeSelection
        : scope.folder
          ? tree.displayPath(scope.folder).split('/').join(' / ')
          : folderName(work, { course: scope.course })
  const filtered = !!query || !!scope.type || !!scope.missing || filter !== 'all'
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
            <span>{t.clearShort}</span>
          </button>
        </>
      ) : (
        <bdi className="truncate muted">{newName(selectedFiles[0])}</bdi>
      )}
      <div className="grow" />
      {selection.length > 1 && (
        <TypeMenu
          types={work.types}
          count={selection.length}
          change={(type) => labelFiles(selection, type)}
        />
      )}
      <button className="btn small" onClick={() => setMoving(selection)}>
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
            ? [
                {
                  label: t.showFolder,
                  icon: <FolderOpen />,
                  action: () => openFolder(locationOf(selectedFiles[0])),
                },
                { label: t.batch, icon: <ListOrdered />, action: () => setRename('batch') },
              ]
            : []),
          ...(selectedFiles.some((file) => !file.hidden)
            ? [{ label: t.later, icon: <Clock3 />, action: () => defer(selection) }]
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
      labels={labels}
      duplicates={extra.length}
      {...{ scope, setup, onMove, editFolder, moveFolder, tree, checked, focus, openFile, renameFile, draft }}
      navigate={reset}
      importHere={() => chooseFiles(scope.folder)}
      newTextFile={() => writeText(true)}
      tools={
        <Menu
          label={t.tools}
          className="tool"
          align="floating"
          items={[
            {
              label: t.mergePdfs,
              icon: <Combine size={16} />,
              action: () =>
                setMerging(
                  checked.length >= 2 && selectedFiles.every((f) => kind(f) === 'pdf') ? 'selection' : 'pdfs',
                ),
            },
            {
              label: t.link,
              icon: <Link2 size={16} />,
              action: () => link(checked.length === 1 ? selectedFiles[0] : active),
            },
            { label: t.byExtension, icon: <FolderTree size={16} />, action: () => group(true) },
          ]}
        >
          <Wrench size={16} />
        </Menu>
      }
    />
  )
  const middle = (
    <section
      className="center"
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes(trayDrag)) {
          e.preventDefault()
          e.dataTransfer.dropEffect = 'move'
          e.currentTarget.dataset.returning = 'true'
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) delete e.currentTarget.dataset.returning
      }}
      onDrop={(e) => {
        delete e.currentTarget.dataset.returning
        const id = e.dataTransfer.getData(trayDrag)
        if (!id) return
        e.preventDefault()
        e.stopPropagation()
        restore(id)
      }}
    >
      <div className="center-head">
        <div className="row list-heading">
          <h1>
            {(scope.folder || scope.special || scope.course !== undefined) && (
              <Tool
                label={t.goUp + (parent ? tree.displayPath(parent) : t.all)}
                onClick={() => (parent ? openFolder(parent) : reset())}
              >
                <ArrowLeft />
              </Tool>
            )}
            <bdi className="truncate" title={location}>
              {location}
            </bdi>
            <span className="badge">{viewed.length}</span>
          </h1>
        </div>
        {!!visibleWork.files.length && (
          <Toolbar
            {...{ query, setQuery, filter, setFilter, sort, setSort, counts }}
            categories={work.types}
            category={scope.type}
            missing={scope.missing}
            setCategory={(type, missing) => setScope({ ...scope, type, missing })}
            addCategory={() => setup({ kind: 'type' })}
          />
        )}
      </div>
      {scope.special === 'duplicates' && extra.length > 0 && (
        <DuplicateTools files={extra} set={hideCopies} />
      )}
      {tip &&
        !draft &&
        !filtered &&
        !scope.special &&
        !scope.folder &&
        !work.courses.length &&
        !!visibleWork.files.length && (
          <div className="first-tip">
            <WandSparkles />
            <p>{work.sample ? t.sampleTip : t.tip}</p>
            <Tool label={t.dismiss} onClick={() => showTip(false)}>
              <X size={15} />
            </Tool>
          </div>
        )}
      {allDeferred && !viewed.length ? (
        <div className="blank">
          <Clock3 size={32} />
          <h3>{t.trayEmptyList}</h3>
          <p>{t.trayReturnHint}</p>
        </div>
      ) : total || draft ? (
        <FileList
          emptyState={
            !draft && scope.type && !scope.folder && !scope.special && !query && filter === 'all'
              ? 'category'
              : filtered
                ? 'filter'
                : scope.special === 'duplicates'
                  ? 'copies'
                  : 'folder'
          }
          files={viewed}
          selection={checked}
          {...{
            work,
            select,
            duplicates,
            linked,
            editing,
            beginEdit,
            finish,
            tree,
            labels,
            labelFiles,
            focus,
            link,
            pins,
            pin,
            match,
            defer,
          }}
          reset={() => reset(filtered ? { ...scope, type: undefined, missing: undefined } : {})}
          all={() => all(viewed, true)}
          showPreview={(id) => {
            preview(id)
            setPanel('preview')
          }}
        />
      ) : (
        <div className="blank">
          <FolderOpen size={36} />
          <h3>{t.drop}</h3>
          <p>{t.folderHint}</p>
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
          {canStart && (
            <button className="link" onClick={() => prepare(false)}>
              {t.backHome}
            </button>
          )}
        </div>
      )}
      {actions}
    </section>
  )
  const rotate = () =>
    commit((w) => ({
      ...w,
      files: w.files.map((f) => (f === displayed ? { ...f, rotation: (f.rotation + 90) % 360 } : f)),
    }))
  return (
    <div
      className={welcome ? 'app home' : 'app'}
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
        <div className="grow" />
        <Tool
          className="language"
          label={locale === 'en' ? 'Français' : 'English'}
          onClick={() => {
            setLocale(changeLanguage(locale === 'en' ? 'fr' : 'en'))
            setError('')
          }}
        >
          <Languages size={17} />
          {locale === 'en' ? 'FR' : 'EN'}
        </Tool>
        <button className="tool help" aria-label={t.guide} onClick={() => showGuide(true)}>
          <CircleHelp />
          <span>{t.guide}</span>
        </button>
        <Tool label={theme === 'dark' ? t.light : t.dark} onClick={toggleTheme}>
          {theme === 'dark' ? <Sun /> : <Moon />}
        </Tool>
        {(!welcome || !!history.past.length || !!history.future.length) && (
          <>
            <i className="divider" />
            <div className="cluster">
              <Tool label={t.undo} onClick={() => goBack()} disabled={!history.past.length}>
                <Undo2 />
              </Tool>
              <Tool label={t.redo} onClick={() => goBack(true)} disabled={!history.future.length}>
                <Redo2 />
              </Tool>
            </div>
          </>
        )}
        {input(false)}
        {input(true)}
        {!draft && !welcome && (
          <div className="workflow">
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
            <button className="btn auto" disabled={!visibleWork.files.length} onClick={organize}>
              <WandSparkles />
              {t.auto}
            </button>
            <button className="btn primary" disabled={!total} onClick={() => setExporting(true)}>
              <Download />
              {t.export}
            </button>
          </div>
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
      {welcome ? (
        <Welcome
          choose={choose}
          folder={folder}
          sample={() => load()}
          start={() => {
            prepare(true)
            setPanel('folders')
          }}
        />
      ) : (
        <>
          <nav aria-label={t.browse} className="panels">
            <button aria-pressed={panel === 'folders'} onClick={() => setPanel('folders')}>
              <Folder />
              {t.folders}
            </button>
            <button aria-pressed={panel === 'files'} onClick={() => setPanel('files')}>
              <Files />
              {t.fileCount}
            </button>
            <button aria-pressed={panel === 'preview'} onClick={() => setPanel('preview')}>
              <Eye />
              {t.preview}
            </button>
          </nav>
          <Columns
            panel={panel}
            initial={widths}
            remember={remember}
            left={left}
            center={middle}
            right={
              <section className="right-panel">
                <Preview
                  file={displayed}
                  rotate={rotate}
                  standalone={panel === 'preview'}
                  typeMenu={
                    displayed &&
                    !displayed.deferred && (
                      <TypeMenu
                        file={displayed}
                        type={labels.get(displayed.id)!}
                        types={work.types}
                        change={(type) => labelFiles([displayed.id], type)}
                      />
                    )
                  }
                />
                {!!total && (
                  <ReviewPanel
                    {...{ tree, labels, pins, deferred, pin, pair, defer, restore }}
                    move={setMoving}
                    preview={(file) => {
                      if (!file.deferred && !map.has(file.id)) reset({ folder: locationOf(file) })
                      preview(file.id)
                      setPanel('preview')
                    }}
                  />
                )}
              </section>
            }
          />
        </>
      )}
      <footer>
        {!welcome && (
          <>
            <HardDrive />
            {t.count(total)}
            <span>·</span>
            {sizeLabel(fileSize(exportWork.files))}
            <div className="grow" />
          </>
        )}
        <SessionControls store={store} history={saved} view={savedView} reset={clear} empty={welcome} />
        {!welcome && (
          <>
            <i className="divider" />
            <button className="tool shortcut" onClick={() => setShortcuts(true)}>
              <Keyboard />
              {t.shortcuts}
            </button>
          </>
        )}
      </footer>
      {guide && (
        <Guide
          close={() => showGuide(false)}
          shortcuts={() => {
            showGuide(false)
            setShortcuts(true)
          }}
        />
      )}
      {shortcuts && <Shortcuts close={() => setShortcuts(false)} />}
      {moving && (
        <MoveDialog work={work} selection={moving} close={() => setMoving(undefined)} apply={commit} />
      )}
      {matching && (
        <MatchDialog
          source={matching}
          pins={pins}
          choose={(target) => pair(matching.file.id, target)}
          close={() => match(undefined)}
        />
      )}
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
      {writing && (
        <NewTextFile
          location={scope.folder ? tree.displayPath(scope.folder) : t.unsorted}
          close={() => writeText(false)}
          create={(file) => {
            writeText(false)
            void load([{ file, path: file.name }], scope.folder)
          }}
        />
      )}
      {folderEdit && (
        <FolderDialog
          edit={folderEdit}
          work={work}
          close={() => editFolder(undefined)}
          save={saveFolder}
          moveFolder={moveFolder}
        />
      )}
      {grouping && (
        <GroupExtension current={scope.folder} work={work} close={() => group(false)} save={saveFolder} />
      )}
      {exporting && (
        <ExportDialog
          work={exportWork}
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
createRoot(document.getElementById('root')!).render(<Root />)
