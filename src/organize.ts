import { key, type Entry, type Workspace } from './model'
import { t } from './text'

export type Destination = { course?: string | null; type?: string; folder?: string }
export type Scope = Destination & { special?: 'duplicates' | 'selection'; missing?: 'td' | 'exam' }
export const typeLabel = (type: string) => (Object.hasOwn(t.defaultTypes, type) ? t.defaultTypes[type] : type)
export const typeClass = (type: string) => 'type-' + (Object.hasOwn(t.defaultTypes, type) ? type : 'custom')
export const categoryLabel = (type: string) =>
  type === 'td' ? t.exercises : type === 'cours' ? t.lectureNotes : typeLabel(type)

export function inScope(file: Entry, scope: Scope) {
  return (
    (scope.course === undefined || file.course === scope.course) &&
    (!scope.type || scope.type === file.type) &&
    (!scope.folder || scope.folder === file.folder)
  )
}
export function folderName(work: Workspace, scope: Scope) {
  const course = work.courses.find((c) => c.id === scope.course)
  return (
    [scope.course === null ? t.unsorted : course?.name, scope.type && typeLabel(scope.type)]
      .filter(Boolean)
      .join(' / ') || t.all
  )
}

export function move(work: Workspace, ids: string[], dest: Destination): Workspace {
  const selected = new Set(ids)
  return changeFiles(work, (f) => {
    if (!selected.has(f.id)) return f
    const folder = 'course' in dest || 'folder' in dest || f.course ? dest.folder : f.folder
    const manualType = dest.type ? true : f.manualType
    if (!f.deferred && inScope(f, dest) && f.folder === folder && manualType === f.manualType) return f
    return { ...f, ...dest, folder, manualType, deferred: undefined }
  })
}

export function setDeferred(work: Workspace, ids: string[], deferred: boolean): Workspace {
  const selected = new Set(ids)
  return changeFiles(work, (file) =>
    selected.has(file.id) && !file.hidden && !!file.deferred !== deferred ? { ...file, deferred } : file,
  )
}

export const invalidChars = /[<>:"/\\|?*\u0000-\u001F]/g
export const reserved = /^(?:con|prn|aux|nul|(?:com|lpt)[1-9¹²³]) *(?:\.|$)/i
export function validName(name: string) {
  return (
    !!name.trim() &&
    name.length <= 255 &&
    !/[ .]$/.test(name) &&
    !name.match(invalidChars) &&
    !reserved.test(name)
  )
}
export function nameError(name: string, taken: string[]) {
  if (!validName(name)) return t.invalid
  return taken.some((n) => key(n) === key(name)) ? t.conflict : ''
}
export function solutionIds(files: Entry[]) {
  return new Set(files.flatMap((f) => (f.linkedTo ? [f.linkedTo] : [])))
}

export const isExercise = (f: Entry) => f.type === 'td' || f.type === 'exam'

export const solutionStem = (question: Entry) => question.stem + '_solution'
export function validSolution(question: Entry, answer: Entry) {
  const stem = solutionStem(question)
  return question.id !== answer.id && validName(stem) && stem.length + answer.ext.length <= 255
}

// The full dialog, pinned choices and drag-and-drop all apply the same edit.
export function linkSolution(work: Workspace, question: Entry, answer: Entry, type: string) {
  if (!validSolution(question, answer)) return work
  return changeFiles(work, (f) => {
    if (f.id === question.id)
      return { ...f, type, manualType: true, folder: f.course ? undefined : f.folder, linkedTo: undefined }
    if (f.id === answer.id)
      return {
        ...f,
        type: 'solution',
        manualType: true,
        course: question.course,
        folder: question.course ? undefined : f.folder,
        linkedTo: question.id,
        stem: solutionStem(question),
      }
    return f
  })
}

// Keep solution names synchronized with their exercise, including after batch edits.
export function changeFiles(work: Workspace, change: (file: Entry) => Entry): Workspace {
  const changed = work.files.map(change)
  const tds = new Map(changed.filter(isExercise).map((f) => [f.id, f]))
  const renamed = new Set(changed.filter((f, i) => f.stem !== work.files[i].stem).map((f) => f.id))
  const files = changed.map((file, i) => {
    if (!file.linkedTo) return file
    const td = tds.get(file.linkedTo)
    if (
      !td ||
      file.type !== 'solution' ||
      (work.files[i].course !== file.course && file.course !== td.course)
    ) {
      return { ...file, linkedTo: undefined }
    }
    // Auto-organized names can retain a suffix like "corrigé" until the question is renamed.
    const stem = renamed.has(td.id) ? solutionStem(td) : file.stem
    if (file.stem === stem && file.course === td.course) return file
    return { ...file, course: td.course, stem, folder: file.course === td.course ? file.folder : undefined }
  })
  return files.every((file, i) => work.files[i] === file) ? work : { ...work, files }
}

export function suggestedNumber(
  work: Workspace,
  picked: Entry[],
  course: string,
  type: string,
  prefix: string,
) {
  const ids = new Set(picked.map((f) => f.id))
  const used = new Set(
    work.files
      .filter((f) => f.course === course && f.type === type && !ids.has(f.id))
      .map((f) => key(f.stem)),
  )
  let n = 1
  for (let i = 1; i < n + picked.length; i++) {
    if (used.has(prefix + i)) n = i + 1
  }
  return n
}
