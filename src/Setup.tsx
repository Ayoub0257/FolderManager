import { useMemo, useState } from 'react'
import { BookMarked, Folder, FolderPlus, Plus } from 'lucide-react'
import type { Workspace } from './model'
import type { Setup } from './Tree'
import { Dialog } from './UI'
import { deleteCourse, folderError, hierarchy, loose, storeFolder } from './folders'
import { FolderSelect } from './FolderDialogs'
import { categoryLabel, move, nameError } from './organize'
import { t } from './text'

export function SetupDialog({
  work,
  edit,
  close,
  save,
}: {
  work: Workspace
  edit: Setup
  close: () => void
  save: (w: Workspace) => void
}) {
  const [value, set] = useState(edit.kind === 'edit' ? edit.course.name : '')
  const title = { type: t.addType, add: t.addCourse, edit: t.renameCourse, delete: t.deleteCourse }[edit.kind]
  const name = value.trimStart().normalize('NFC')
  const id = 'course' in edit ? edit.course.id : ''
  const tree = useMemo(() => hierarchy(work), [work])
  const check =
    edit.kind === 'type'
      ? [...work.types, ...work.courses.flatMap((c) => (tree.children.get(c.id) || []).map((n) => n.name))]
      : (tree.children.get(edit.kind === 'edit' ? edit.course.parent || null : null) || [])
          .filter((n) => n.id !== id)
          .map((n) => n.name)
  const message = nameError(name, check)
  function submit() {
    if (edit.kind === 'delete') save(deleteCourse(work, id))
    else if (!message) {
      if (edit.kind === 'type') save({ ...work, types: [...work.types, name] })
      else
        save({
          ...work,
          courses: id
            ? work.courses.map((c) => (c.id === id ? { ...c, name } : c))
            : [...work.courses, { id: crypto.randomUUID(), name }],
        })
    }
  }
  return (
    <Dialog title={title} close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        {edit.kind === 'delete' ? (
          <>
            <h3>{edit.course.name}</h3>
            <p>{t.deleteHint}</p>
          </>
        ) : (
          <>
            {edit.kind === 'add' && <p>{t.addCourseHint}</p>}
            {edit.kind === 'type' && <p>{t.addCategoryHint}</p>}
            <label>
              {edit.kind === 'type' ? t.typeName : t.courseName}
              <input
                data-focus
                placeholder={
                  edit.kind === 'add' ? t.courseExample : edit.kind === 'type' ? t.categoryExample : undefined
                }
                value={value}
                onFocus={(e) => e.target.select()}
                onChange={(e) => set(e.target.value)}
              />
              {value && message && <small className="danger">{message}</small>}
            </label>
          </>
        )}
        <div className="end">
          <button className="btn" type="button" onClick={close}>
            {t.cancel}
          </button>
          {edit.kind === 'delete' ? (
            <button className="btn destructive">{t.remove}</button>
          ) : (
            <button disabled={!!message} className="btn primary">
              {edit.kind === 'edit' ? t.save : title}
            </button>
          )}
        </div>
      </form>
    </Dialog>
  )
}

export function DestinationFields({
  work,
  course,
  type,
  change,
  movable = false,
}: {
  work: Workspace
  course: string
  type: string
  change: (c: string, type: string) => void
  movable?: boolean
}) {
  return (
    <div className="fields">
      <label>
        {t.course}
        <select aria-label={t.course} value={course} onChange={(e) => change(e.target.value, type)}>
          {movable && (
            <>
              <option value="">{t.keepCourse}</option>
              <option value="-">{t.unsorted}</option>
            </>
          )}
          {work.courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t.category}
        <select aria-label={t.category} value={type} onChange={(e) => change(course, e.target.value)}>
          {movable && <option value="">{t.keepType}</option>}
          {work.types.map((v) => (
            <option key={v} value={v}>
              {categoryLabel(v)}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}

export function MoveDialog({
  work,
  close,
  apply,
  selection,
}: {
  work: Workspace
  close: () => void
  apply: (next: Workspace) => void
  selection: string[]
}) {
  const [[course, type], set] = useState(['', ''])
  const [folder, pick] = useState('')
  const [byCourse, switchMode] = useState(false)
  const tree = useMemo(() => hierarchy(work), [work])
  const [adding, setup] = useState<Setup>()
  const [creating, create] = useState(!tree.sorted.some((n) => n.id !== loose))
  const [name, change] = useState('')
  const clean = name.trimStart().normalize('NFC')
  const error = folderError(tree, clean, folder || null)
  const disabled = byCourse ? !course && !type : creating ? !!error : !folder
  return (
    <Dialog title={t.moveCount(selection.length)} close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (disabled) return
          if (byCourse) {
            apply(
              move(work, selection, {
                ...(course && { course: course === '-' ? null : course }),
                ...(type && { type }),
              }),
            )
          } else if (creating) {
            const id = crypto.randomUUID()
            const next = storeFolder(work, { id, name: clean, parent: folder || null })
            apply(move(next, selection, hierarchy(next).destination(id, true)))
          } else apply(move(work, selection, tree.destination(folder, true)))
          close()
        }}
      >
        <div className="switcher">
          <button
            type="button"
            className={!byCourse ? 'on' : ''}
            aria-pressed={!byCourse}
            onClick={() => switchMode(false)}
          >
            <Folder />
            {t.folder}
          </button>
          <button
            type="button"
            className={byCourse ? 'on' : ''}
            aria-pressed={byCourse}
            onClick={() => switchMode(true)}
          >
            <BookMarked />
            {t.byCourse}
          </button>
        </div>
        {byCourse ? (
          <>
            <p>{course && course !== '-' ? t.moveCourseHint : t.moveCategoryHint}</p>
            <DestinationFields {...{ work, course, type }} change={(c, t) => set([c, t])} movable />
            <div className="row move-links">
              <button type="button" className="link" onClick={() => setup({ kind: 'add' })}>
                <Plus size={15} />
                {t.addCourse}
              </button>
              <button type="button" className="link" onClick={() => setup({ kind: 'type' })}>
                <Plus size={15} />
                {t.addType}
              </button>
            </div>
          </>
        ) : (
          <>
            <p>{creating ? t.moveNewHint : t.moveHint}</p>
            {creating && (
              <label>
                {t.folderName}
                <input dir="auto" value={name} onChange={(e) => change(e.target.value)} />
                {name && error && <small className="danger">{error}</small>}
              </label>
            )}
            <FolderSelect
              tree={tree}
              value={folder}
              change={pick}
              allowRoot={creating}
              label={creating ? t.parent : t.destination}
            />
            <button
              type="button"
              className="link move-links"
              onClick={() => {
                create(!creating)
                pick('')
              }}
            >
              {creating ? <Folder size={16} /> : <FolderPlus size={16} />}
              {creating ? t.chooseExisting : t.newFolder}
            </button>
          </>
        )}
        <div className="end">
          <button className="btn" type="button" onClick={close}>
            {t.cancel}
          </button>
          <button disabled={disabled} className="btn primary">
            {t.move}
          </button>
        </div>
      </form>
      {adding && (
        <SetupDialog
          work={work}
          edit={adding}
          close={() => setup(undefined)}
          save={(next) => {
            apply(next)
            if (adding.kind === 'add') set([next.courses.at(-1)!.id, type])
            if (adding.kind === 'type') set([course, next.types.at(-1)!])
            setup(undefined)
          }}
        />
      )}
    </Dialog>
  )
}
