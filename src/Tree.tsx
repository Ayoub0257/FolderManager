import { useState, type DragEvent, type ReactNode } from 'react'
import {
  Copy,
  BookOpen,
  CircleCheck,
  ClipboardList,
  Files,
  FileText,
  GraduationCap,
  BookMarked,
  BookPlus,
  Inbox,
  ChevronDown,
  ChevronRight,
  Folder,
  FolderOpen,
  FolderPlus,
  FilePlus2,
  FolderInput,
  Ellipsis,
  Pencil,
  Trash2,
  Tag,
  FileImage,
  File,
  ListChecks,
  ChevronsDownUp,
} from 'lucide-react'
import { Menu, Tool } from './UI'
import { Editor } from './Rename'
import { t } from './text'
import { kind, newName, type Course, type Entry, type Workspace } from './model'
import { typeClass, type Destination, type Scope } from './organize'
import { folderLabel, loose, type Branch, type Hierarchy } from './folders'
import type { FolderEdit } from './FolderDialogs'
import { dragFiles, draggedIds, dragType } from './drag'

export type Setup = { kind: 'add' | 'type' } | { kind: 'edit' | 'delete'; course: Course }
const folderDrag = 'application/x-coursefold-folder'

interface TreeProps {
  expanded: string[]
  toggle: (ids: string[]) => void
  duplicates: number
  work: Workspace
  labels: Map<string, string>
  scope: Scope
  navigate: (scope: Scope) => void
  setup: (state: Setup) => void
  onMove: (ids: string[], dest: Destination) => void
  editFolder: (edit: FolderEdit) => void
  moveFolder: (id: string, parent: string | null) => void
  tree: Hierarchy
  checked: string[]
  focus: string
  openFile: (file: Entry, ctrl: boolean, shift: boolean) => void
  renameFile: (file: Entry, value: string) => void
  draft: boolean
  importHere: () => void
  newTextFile: () => void
  tools: ReactNode
}

export function CategoryIcon({ type }: { type: string }) {
  const icons = {
    cours: BookOpen,
    td: ClipboardList,
    solution: CircleCheck,
    exam: GraduationCap,
    other: FileText,
  }
  const builtin = Object.hasOwn(icons, type)
  const Icon = builtin ? icons[type as keyof typeof icons] : Tag
  return <Icon size={16} className={typeClass(type)} />
}

export function Tree({
  expanded,
  toggle,
  duplicates,
  work,
  labels,
  scope,
  navigate,
  setup,
  onMove,
  editFolder,
  moveFolder,
  tree,
  checked,
  focus,
  openFile,
  renameFile,
  draft,
  importHere,
  newTextFile,
  tools,
}: TreeProps) {
  const [target, hover] = useState('')
  const [draggedCourse, dragCourse] = useState('')
  const [editing, edit] = useState('')
  const checkedSet = new Set(checked)
  const n = work.files.length
  const assigned = n - (tree.counts.get(loose) || 0)
  function drop(id: string | null, dest?: Destination) {
    const tag = id || 'root'
    return {
      'data-active': target === tag,
      onDragOver: (e: DragEvent) => {
        if (!(dest && e.dataTransfer.types.includes(dragType)) && !e.dataTransfer.types.includes(folderDrag))
          return
        e.preventDefault()
        e.dataTransfer.dropEffect = 'move'
        hover(tag)
      },
      onDragLeave: (e: DragEvent) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) hover('')
      },
      onDrop: (e: DragEvent) => {
        const data = e.dataTransfer.getData(dragType)
        const folder = e.dataTransfer.getData(folderDrag)
        hover('')
        dragCourse('')
        if (!data && !folder) return
        e.preventDefault()
        e.stopPropagation()
        if (folder) moveFolder(folder, id)
        else if (data && dest) onMove(draggedIds(e), dest)
      },
    }
  }
  function nav(s: Scope, label: string, icon: ReactNode, count: number) {
    const current = !scope.folder && scope.course === undefined && s.special === scope.special
    return (
      <button
        key={label}
        className={'nav' + (current ? ' current' : '')}
        onClick={() => navigate(s)}
        aria-current={current ? 'page' : undefined}
      >
        {icon}
        <bdi className="truncate">{label}</bdi>
        <span>{count}</span>
      </button>
    )
  }
  function fileRow(file: Entry) {
    const Icon = kind(file) === 'image' ? FileImage : kind(file) === 'pdf' ? FileText : File
    const picking = checkedSet.has(file.id)
    const rename = () => edit(file.id)
    return (
      <div
        key={file.id}
        className={'tree-file' + (focus === file.id ? ' focused' : '') + (picking ? ' marked' : '')}
        draggable={editing !== file.id}
        onDragStart={(e) => dragFiles(e, file, checked)}
      >
        <Icon size={15} className={typeClass(labels.get(file.id)!)} />
        {editing === file.id ? (
          <Editor
            file={file}
            finish={(value) => {
              if (value && value !== file.stem) renameFile(file, value)
              edit('')
            }}
          />
        ) : (
          <>
            <button
              className="tree-name"
              title={newName(file)}
              onClick={(e) => openFile(file, e.ctrlKey || e.metaKey, e.shiftKey)}
              onDoubleClick={rename}
              onKeyDown={(e) => {
                if (e.key === 'F2') {
                  e.preventDefault()
                  e.stopPropagation()
                  rename()
                }
              }}
            >
              <bdi className="truncate">{newName(file)}</bdi>
            </button>
            <Tool label={t.editFile + newName(file)} onClick={rename}>
              <Pencil size={13} />
            </Tool>
          </>
        )}
      </div>
    )
  }
  function renderNode(node: Branch): ReactNode {
    const { id, course, type } = node
    const open = expanded.includes(id)
    const change = () => toggle(open ? expanded.filter((v) => v !== id) : [...expanded, id])
    const label = folderLabel(node)
    const count = tree.counts.get(id) || 0
    const merging = course && target === id && draggedCourse && !tree.within(id, draggedCourse)
    if (
      draft &&
      !count &&
      (id === loose || node.imported) &&
      !tree.children.get(id)?.some((c) => !c.imported)
    )
      return null
    const index = course ? work.courses.findIndex((c) => c.id === id) : -1
    const rename = () => (course ? setup({ kind: 'edit', course }) : editFolder({ kind: 'rename', node }))
    const newFolder = () => editFolder({ kind: 'create', parent: id })
    const active =
      scope.folder === id ||
      (!scope.folder &&
        ((course && scope.course === id && !scope.type) || (id === loose && scope.course === null)))
    const Icon = id === loose ? Inbox : course ? BookMarked : open ? FolderOpen : Folder
    return (
      <div key={id} className="tree-node">
        <div
          className={'nav folder-row' + (course ? ' course' : '') + (active ? ' current' : '')}
          draggable={id !== loose}
          data-folder={tree.path(id)}
          onDragStart={(e) => {
            e.dataTransfer.effectAllowed = 'move'
            e.dataTransfer.setData(folderDrag, id)
            if (course) dragCourse(id)
          }}
          onDragEnd={() => dragCourse('')}
          onKeyDown={(e) => {
            if (e.key === 'F2' && id !== loose) {
              e.preventDefault()
              e.stopPropagation()
              rename()
            }
            if ((e.key === 'ArrowRight' && !open) || (e.key === 'ArrowLeft' && open)) change()
          }}
          {...drop(id, tree.destination(id))}
        >
          {count || tree.children.get(id)?.length ? (
            <Tool label={(open ? t.collapseCourse : t.expandCourse) + label} onClick={change}>
              {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            </Tool>
          ) : (
            <span className="tree-indent" />
          )}
          <button
            className="course-title"
            aria-current={active ? 'page' : undefined}
            title={tree.displayPath(id)}
            onClick={() => {
              navigate({ folder: id })
              if (!open) change()
            }}
            onDoubleClick={() => {
              if (id !== loose) rename()
            }}
          >
            {type ? <CategoryIcon type={type} /> : <Icon size={16} />}
            <bdi className="truncate">{label}</bdi>
            {index >= 0 && index < 9 && <kbd>{index + 1}</kbd>}
          </button>
          <span className={course ? 'course-count' : 'folder-count'}>{merging ? t.merge : count}</span>
          {id !== loose && (
            <Menu
              label={(course ? t.courseMenu : t.folderMenu) + label}
              className="tool"
              align="floating"
              items={[
                {
                  label: course ? t.renameCourse : t.renameFolder,
                  icon: <Pencil size={15} />,
                  action: rename,
                },
                { label: t.addSubfolder, icon: <FolderPlus size={15} />, action: newFolder },
                {
                  label: t.moveFolder,
                  icon: <FolderInput size={15} />,
                  action: () => editFolder({ kind: 'move', node }),
                },
                ...(course
                  ? [
                      {
                        label: t.deleteCourse,
                        icon: <Trash2 size={15} />,
                        danger: true,
                        action: () => setup({ kind: 'delete', course }),
                      },
                    ]
                  : []),
              ]}
            >
              <Ellipsis size={15} />
            </Menu>
          )}
        </div>
        {open && (
          <div className="branches">
            {(tree.children.get(id) || []).map(renderNode)}
            {(tree.direct.get(id) || []).map(fileRow)}
          </div>
        )}
      </div>
    )
  }
  return (
    <aside aria-label={t.browse}>
      <div className="group library">
        {nav({}, t.all, <Files />, n)}
        {nav({ special: 'duplicates' }, t.duplicates, <Copy />, duplicates)}
        {!!checked.length && nav({ special: 'selection' }, t.scopeSelection, <ListChecks />, checked.length)}
      </div>
      <div className="group explore">
        <div className="explorer-head" {...drop(null)}>
          <h4>{t.folders}</h4>
          <div className="explorer-actions">
            {!draft && (
              <Menu
                label={t.newFile}
                className="tool"
                align="floating"
                items={[
                  { label: t.chooseFiles, icon: <Files size={16} />, action: importHere },
                  { label: t.textFile, icon: <FileText size={16} />, action: newTextFile },
                ]}
              >
                <FilePlus2 size={16} />
              </Menu>
            )}
            <Tool
              label={t.newFolder}
              onClick={() => editFolder({ kind: 'create', parent: scope.folder || null })}
            >
              <FolderPlus size={16} />
            </Tool>
            <Tool label={t.addCourse} onClick={() => setup({ kind: 'add' })}>
              <BookPlus size={16} />
            </Tool>
            <Tool label={t.collapseAll} onClick={() => toggle([])}>
              <ChevronsDownUp size={16} />
            </Tool>
          </div>
          {!!n && tools}
        </div>
        <div className="tree-scroll">{(tree.children.get(null) || []).map(renderNode)}</div>
      </div>
      {!!n && (
        <div className="progress">
          <div className="row">
            {t.organized}
            <span>
              {assigned} / {n}
            </span>
          </div>
          <div>
            <i style={{ width: (assigned / n) * 100 + '%' }} />
          </div>
        </div>
      )}
    </aside>
  )
}
