import { useState } from 'react'
import type { Workspace } from './model'
import type { Setup } from './Tree'
import { Dialog } from './UI'
import { deleteCourse, hierarchy } from './folders'
import { FolderSelect } from './FolderDialogs'
import { nameError, typeLabel, type Destination } from './organize'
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
  const check =
    edit.kind === 'type'
      ? [
          ...work.types,
          ...work.courses.flatMap((c) => (hierarchy(work).children.get(c.id) || []).map((n) => n.name)),
        ]
      : (hierarchy(work).children.get(edit.kind === 'edit' ? edit.course.parent || null : null) || [])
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
          <label>
            {edit.kind === 'type' ? t.typeName : t.courseName}
            <input
              data-focus
              value={value}
              onFocus={(e) => e.target.select()}
              onChange={(e) => set(e.target.value)}
            />
            {value && message && <small className="danger">{message}</small>}
          </label>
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
        <select value={course} onChange={(e) => change(e.target.value, type)}>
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
        {t.type}
        <select value={type} onChange={(e) => change(course, e.target.value)}>
          {movable && <option value="">{t.keepType}</option>}
          {work.types.map((v) => (
            <option key={v} value={v}>
              {typeLabel(v)}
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
}: {
  work: Workspace
  close: () => void
  apply: (dest: Destination) => void
}) {
  const [[course, type], set] = useState(['', ''])
  const [folder, pick] = useState('')
  const tree = hierarchy(work)
  return (
    <Dialog title={t.moveFiles} close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          apply(
            folder
              ? tree.destination(folder, true)
              : { ...(course && { course: course === '-' ? null : course }), ...(type && { type }) },
          )
          close()
        }}
      >
        <FolderSelect
          tree={tree}
          value={folder}
          change={(id) => {
            pick(id)
            set(['', ''])
          }}
        />
        <DestinationFields
          {...{ work, course, type }}
          change={(c, t) => {
            pick('')
            set([c, t])
          }}
          movable
        />
        <div className="end">
          <button className="btn" type="button" onClick={close}>
            {t.cancel}
          </button>
          <button disabled={!folder && !type && !course} className="btn primary">
            {t.move}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
