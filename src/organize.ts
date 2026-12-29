import { key, type Entry, type Workspace } from './model'
import { t } from './text'

export type Destination = { course?: string | null; type?: string; folder?: string }
export type Scope = Destination & { special?: 'duplicates' | 'selection'; missing?: 'td' | 'exam' }
export const typeLabel = (type: string) => (Object.hasOwn(t.defaultTypes, type) ? t.defaultTypes[type] : type)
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
    if (inScope(f, dest) && f.folder === folder) return f
    return { ...f, ...dest, folder }
  })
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

// Keep solution names synchronized with their exercise, including after batch edits.
export function changeFiles(work: Workspace, change: (file: Entry) => Entry): Workspace {
  const changed = work.files.map(change)
  const tds = new Map(changed.filter(isExercise).map((f) => [f.id, f]))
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
    const stem = td.stem + '_solution'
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
