import { useState, type DragEvent, type ReactNode } from 'react'
import {
  Copy,
  BookOpen,
  CircleCheck,
  ClipboardList,
  Files,
  FileText,
  GraduationCap,
  Inbox,
  Plus,
  ChevronDown,
  ChevronRight,
  Folder,
  FolderOpen,
  FolderPlus,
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
import { typeLabel, type Destination, type Scope } from './organize'
import { loose, type Branch, type Hierarchy } from './folders'
import type { FolderEdit } from './FolderDialogs'

export type Setup = { kind: 'add' | 'type' } | { kind: 'edit' | 'delete'; course: Course }
export const dragType = 'application/x-coursefold'
const folderDrag = 'application/x-coursefold-folder'

interface TreeProps {
  expanded: string[]
  toggle: (ids: string[]) => void
  duplicates: number
  work: Workspace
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
}

export function Tree({
  expanded,
  toggle,
  duplicates,
  work,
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
}: TreeProps) {
  const [target, hover] = useState('')
  const [editing, edit] = useState('')
  const [showTypes, types] = useState(true)
  const checkedSet = new Set(checked)
  const n = work.files.length
  const assigned = n - (tree.counts.get(loose) || 0)
  function drop(id: string | null, dest?: Destination) {
    const tag = id || (dest ? 'type-' + dest.type : 'root')
    return {
      'data-active': target === tag,
      onDragOver: (e: DragEvent) => {
        if (
          !(dest && e.dataTransfer.types.includes(dragType)) &&
          !(e.dataTransfer.types.includes(folderDrag) && (id !== null || !dest))
        )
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
        if (!data && !folder) return
        e.preventDefault()
        e.stopPropagation()
        if (folder && (id !== null || !dest)) moveFolder(folder, id)
        else if (data && dest) onMove(JSON.parse(data), dest)
      },
    }
  }
  function nav(s: Scope, label: string, icon: ReactNode, count: number) {
    const current =
      !scope.folder &&
      !scope.course &&
      scope.course !== null &&
      s.special === scope.special &&
      s.type === scope.type
    return (
      <button
        key={label}
        className={'nav' + (current ? ' current' : '')}
        onClick={() => navigate(s)}
        {...(s.type ? drop(null, s) : {})}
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
        onDragStart={(e) => {
          e.dataTransfer.effectAllowed = 'move'
          e.dataTransfer.setData(dragType, JSON.stringify(picking ? checked : [file.id]))
        }}
      >
        <Icon size={15} className={'format-' + kind(file)} />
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
    const { id, name, course, type } = node
    const open = expanded.includes(id)
    const change = () => toggle(open ? expanded.filter((v) => v !== id) : [...expanded, id])
    const label = id === loose ? t.unsorted : type === name ? typeLabel(type) : name
    const count = tree.counts.get(id) || 0
    if (
      draft &&
      !count &&
      (node.type || id === loose || node.imported) &&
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
    const Icon = id === loose ? Inbox : open ? FolderOpen : Folder
    return (
      <div key={id} className="tree-node">
        <div
          className={'nav folder-row' + (course ? ' course' : '') + (active ? ' current' : '')}
          draggable={id !== loose}
          data-folder={tree.path(id)}
          onDragStart={(e) => {
            e.dataTransfer.effectAllowed = 'move'
            e.dataTransfer.setData(folderDrag, id)
          }}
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
          <Tool label={(open ? t.collapseCourse : t.expandCourse) + label} onClick={change}>
            {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          </Tool>
          <button
            className="course-title"
            title={tree.path(id)}
            onClick={() => {
              navigate({ folder: id })
              if (!open) change()
            }}
            onDoubleClick={() => {
              if (id !== loose) rename()
            }}
          >
            <Icon size={16} />
            <bdi className="truncate">{label}</bdi>
            {index >= 0 && index < 9 && <kbd>{index + 1}</kbd>}
          </button>
          <span className={course ? 'course-count' : 'folder-count'}>{count}</span>
          {id !== loose && (
            <Menu
              label={(course ? t.courseMenu : t.folderMenu) + label}
              className="tool"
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
    <aside>
      <div className="group library">
        {nav({}, t.all, <Files />, n)}
        {nav({ special: 'duplicates' }, t.duplicates, <Copy />, duplicates)}
        {!!checked.length && nav({ special: 'selection' }, t.scopeSelection, <ListChecks />, checked.length)}
      </div>
      <div className="group explore">
        <h4 {...drop(null)}>
          {draft ? t.proposed : t.explorer}
          <div className="cluster">
            <Tool
              label={t.newFolder}
              onClick={() => editFolder({ kind: 'create', parent: scope.folder || null })}
            >
              <FolderPlus size={16} />
            </Tool>
            <Tool label={t.collapseAll} onClick={() => toggle([])}>
              <ChevronsDownUp size={16} />
            </Tool>
          </div>
        </h4>
        <div className="tree-scroll">{(tree.children.get(null) || []).map(renderNode)}</div>
        <button className="add-course" onClick={() => setup({ kind: 'add' })}>
          <Plus />
          {t.addCourse}
        </button>
      </div>
      <div className="group type-list">
        <h4>
          <button className="section-toggle" onClick={() => types(!showTypes)}>
            {t.fileTypes}
            {showTypes ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
          </button>
          <Tool label={t.addType} onClick={() => setup({ kind: 'type' })}>
            <Plus />
          </Tool>
        </h4>
        {showTypes &&
          work.types.map((type, i) => {
            const Icon = [BookOpen, ClipboardList, CircleCheck, GraduationCap, FileText][i] || Tag
            return nav(
              { type },
              typeLabel(type),
              <Icon className={'type-' + (i < 5 ? type : 'other')} />,
              work.files.filter((f) => f.type === type).length,
            )
          })}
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
