import { classify, exerciseNumber, fileType } from './auto'
import { key, type Entry, type Workspace } from './model'
import { solutionIds } from './organize'

export interface MatchFile {
  file: Entry
  type: string
  course?: string
}

// Loose imports can be pinned before the user runs Auto-organize. An explicit category wins.
export function matchFile(work: Workspace, file: Entry, linked: Set<string>): MatchFile | undefined {
  if (file.hidden || file.deferred || file.linkedTo || linked.has(file.id)) return
  const type = fileType(file, work)
  if (!['td', 'exam', 'solution'].includes(type)) return
  if (file.course) return { file, type, course: work.courses.find((c) => c.id === file.course)?.name }
  const hint = classify(file, work)
  return { file, type, course: hint?.course?.name || hint?.prefix }
}

export function opposite(a: MatchFile, b: MatchFile) {
  return (a.type === 'solution') !== (b.type === 'solution')
}

export function rankedMatches(source: MatchFile, pins: MatchFile[]) {
  const number = exerciseNumber(source.file.stem)
  return pins
    .filter((pin) => opposite(source, pin))
    .map((pin) => {
      const sameCourse =
        source.file.course && pin.file.course
          ? source.file.course === pin.file.course
          : source.course && pin.course && key(source.course) === key(pin.course)
      const likely = !!sameCourse && !!number && number === exerciseNumber(pin.file.stem)
      return { pin, likely }
    })
    .sort((a, b) => Number(b.likely) - Number(a.likely))
}

export function togglePin(work: Workspace, id: string): Workspace {
  const pins = work.pins || []
  return { ...work, pins: pins.includes(id) ? pins.filter((v) => v !== id) : [id, ...pins] }
}

// Prune pins in the same history step as a link, deletion, type change or tray move.
export function keepValidPins(before: Workspace, next: Workspace): Workspace {
  if (
    !next.pins?.length ||
    (before.files === next.files && before.types === next.types && before.courses === next.courses)
  )
    return next
  const old = new Map(before.files.map((f) => [f.id, f]))
  const current = new Map(next.files.map((f) => [f.id, f]))
  const linked = solutionIds(next.files.filter((f) => !f.hidden))
  const pins = next.pins.filter((id) => {
    const prev = old.get(id)
    const file = current.get(id)
    if (!prev || !file) return false
    const match = matchFile(next, file, linked)
    // Confirming an inferred TD as a TD keeps its pin. Reclassifying it clears the pin.
    return match && fileType(prev, before) === match.type
  })
  return pins.length === next.pins.length ? next : { ...next, pins }
}
