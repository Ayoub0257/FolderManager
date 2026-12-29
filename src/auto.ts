import { hierarchy, locationOf } from './folders'
import { key, type Course, type Entry, type Workspace } from './model'
import { isExercise, validName } from './organize'

// Match complete words and number boundaries. Never inspect file contents.
const markers: Record<string, string[]> = {
  td: ['td', 'tds', 'exercise', 'exercises', 'exercice', 'exercices', 'worksheet', 'تمرين', 'تمارين'],
  exam: ['exam', 'exams', 'examen', 'examens', 'midterm', 'controle', 'quiz', 'امتحان', 'اختبار'],
  cours: ['cours', 'course', 'lecture', 'lectures', 'lesson', 'chapitre', 'chapter', 'درس', 'محاضرة'],
  solution: [
    'solution',
    'solutions',
    'sol',
    'corrige',
    'corriges',
    'correction',
    'corrections',
    'answer',
    'answers',
    'حل',
    'حلول',
  ],
}
function words(value: string): string[] {
  return (
    key(value)
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .match(/\p{L}+|\p{N}+/gu) || []
  )
}
function contains(haystack: string[], needle: string[]) {
  return needle.length && haystack.some((_, i) => needle.every((word, k) => word === haystack[i + k]))
}

interface Match {
  type: string
  course?: Course
  prefix?: string
}
function classify(file: Entry, work: Workspace): Match | undefined {
  const tokens = words(file.stem)
  const known = work.courses.filter((c) => contains(tokens, words(c.name)))
  if (known.length > 1) return
  const aliases = new Map<string, string>()
  for (const type of work.types) {
    if (type === 'other') continue
    for (const alias of Object.hasOwn(markers, type) ? markers[type] : [type])
      aliases.set(words(alias).join(' '), type)
  }
  const hits = [...aliases].flatMap(([marker, type]) => {
    const parts = marker.split(' ')
    const index = tokens.findIndex((_, i) => parts.every((word, k) => word === tokens[i + k]))
    return index < 0 ? [] : [{ type, index }]
  })
  const distinct = new Set(hits.map((h) => h.type))
  const solved = distinct.delete('solution')
  if (distinct.size > 1 || (!distinct.size && !solved)) return
  const type = solved ? 'solution' : [...distinct][0]
  if (known.length) return { type, course: known[0] }
  const cut = Math.min(...hits.map((h) => h.index))
  if (!cut) return { type }
  // Only infer short, explicit labels before a marker, such as "Analyse_TD1".
  const original = file.stem.match(/[\p{L}\p{M}]+|\p{N}+/gu) || []
  const prefix = original.slice(0, cut).join(' ')
  if (
    cut > 3 ||
    !/^\p{L}/u.test(prefix) ||
    !validName(prefix) ||
    [
      'copy',
      'scan',
      'img',
      'doc',
      'document',
      'unknown',
      'new',
      'other',
      'others',
      'unsorted',
      'file',
      'screenshot',
    ].includes(tokens[0])
  )
    return
  return { type, prefix }
}

export function organizeByName(work: Workspace): Workspace {
  const tree = hierarchy(work)
  const roots = new Map((tree.children.get(null) || []).map((node) => [key(node.name), node.id]))
  const courses = [...work.courses]
  const folders = [...(work.folders || [])]
  function general(name: string) {
    let id = roots.get(key(name))
    if (!id) {
      id = crypto.randomUUID()
      folders.push({ id, name, parent: null, imported: true })
      roots.set(key(name), id)
    }
    return id
  }
  function assign(file: Entry): Entry {
    if (file.hidden) return file
    const match = classify(file, work)
    if (!match) return { ...file, course: null, type: 'other', folder: general('Others') }
    const { prefix, type } = match
    let course = match.course
    if (prefix) {
      const label = words(prefix).join(' ')
      course = courses.find((c) => words(c.name).join(' ') === label)
      if (!course) {
        const existing = roots.get(key(prefix))
        if (existing) {
          const nested =
            tree.children.get(existing)?.find((n) => key(n.name) === key(type)) ||
            folders.find((n) => n.parent === existing && key(n.name) === key(type))
          const folder = nested?.id || crypto.randomUUID()
          if (!nested) folders.push({ id: folder, name: type, parent: existing, imported: true })
          return { ...file, course: null, type, folder }
        }
        course = { id: crypto.randomUUID(), name: prefix }
        courses.push(course)
        roots.set(key(prefix), course.id)
      }
    }
    if (course) return { ...file, course: course.id, type, folder: undefined }
    return { ...file, course: null, type, folder: general(type) }
  }
  const linkedQuestions = new Set(work.files.flatMap((f) => (f.linkedTo ? [f.linkedTo] : [])))
  const files = work.files.map((file) => {
    const next = assign(file)
    if (linkedQuestions.has(file.id) && !isExercise(next)) return { ...file }
    return next
  })
  const byId = new Map(files.map((f) => [f.id, f]))
  // Preserve existing links. Only add a link when exactly one base name matches.
  const exercises = new Map<string, Entry[]>()
  const matchKey = (file: Entry, stem: string) => JSON.stringify([file.course, key(stem)])
  for (const file of files) {
    if (file.hidden || !isExercise(file)) continue
    const k = matchKey(file, file.stem)
    exercises.set(k, [...(exercises.get(k) || []), file])
  }
  for (const answer of files) {
    if (answer.hidden) continue
    if (answer.linkedTo) {
      const question = byId.get(answer.linkedTo)
      if (!question || !isExercise(question)) continue
      answer.course = question.course
      answer.type = 'solution'
      answer.folder = question.course ? undefined : general('solution')
    } else if (answer.type === 'solution' && /_solution$/i.test(answer.stem)) {
      const matches = exercises.get(matchKey(answer, answer.stem.slice(0, -9)))
      if (matches?.length === 1 && answer.stem === matches[0].stem + '_solution')
        answer.linkedTo = matches[0].id
    }
  }
  const result = { ...work, courses, files, folders }
  const output = hierarchy(result)
  const used = new Set(files.flatMap((f) => output.lineage(locationOf(f)).map((n) => n.id)))
  for (const node of output.nodes.values())
    if (!node.imported) {
      for (const parent of output.lineage(node.parent)) used.add(parent.id)
    }
  return { ...result, folders: folders.filter((f) => !f.imported || used.has(f.id)) }
}
