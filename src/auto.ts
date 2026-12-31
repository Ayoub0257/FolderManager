import { hierarchy, locationOf } from './folders'
import { key, type Course, type Entry, type Workspace } from './model'
import { changeFiles, isExercise, solutionIds, validName } from './organize'

// Match complete words and number boundaries. Never inspect file contents.
const markers: Record<string, string[]> = {
  td: [
    'td',
    'tds',
    'tp',
    'tps',
    'serie',
    'series',
    'exercise',
    'exercises',
    'exercice',
    'exercices',
    'worksheet',
    'تمرين',
    'تمارين',
  ],
  exam: [
    'exam',
    'exams',
    'examen',
    'examens',
    'examenrattrapage',
    'examrattrapage',
    'er',
    'normal',
    'normale',
    'examennormal',
    'sessionnormal',
    'sessionnormale',
    'ds',
    'partiel',
    'partiels',
    'rattrapage',
    'rattrapages',
    'midterm',
    'controle',
    'quiz',
    'امتحان',
    'اختبار',
  ],
  cours: ['cours', 'course', 'lecture', 'lectures', 'lesson', 'chapitre', 'chapter', 'درس', 'محاضرة'],
  solution: [
    'solution',
    'solutions',
    'sol',
    'sols',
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
function parts(value: string): string[] {
  // Split joined labels like ExamenRattrapage. Keep the ordinal 1er together
  // so a file named "1er semestre" does not look like an ER.
  const stem = value.normalize('NFC').replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2')
  return stem.match(/(?<![\p{L}\p{N}])1er(?![\p{L}\p{N}])|[\p{L}\p{M}]+|\p{N}+/giu) || []
}
const fold = (word: string) => word.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
const words = (value: string) => parts(value).map(fold)

// Every row uses the same category names. Compile them once per list, with
// custom names taking precedence over built-in aliases such as TP.
const aliasCache = new WeakMap<string[], { type: string; alias: string[] }[]>()
function typeAliases(types: string[]) {
  const saved = aliasCache.get(types)
  if (saved) return saved
  const aliases = new Map<string, string>()
  for (const type of types) {
    if (type === 'other') continue
    for (const alias of Object.hasOwn(markers, type) ? markers[type] : [type])
      aliases.set(words(alias).join(' '), type)
  }
  const compiled = [...aliases].map(([name, type]) => ({ type, alias: name.split(' ') }))
  aliasCache.set(types, compiled)
  return compiled
}

const months = new Set(
  words(
    [
      'janvier février mars avril mai juin juillet août septembre octobre novembre décembre',
      'janv fév févr avr juil juill sept oct nov déc',
      'January February March April May June July August September October November December',
      'Jan Feb Mar Apr Jun Jul Aug Sep Oct Nov Dec',
      'يناير فبراير مارس أبريل ماي يونيو يوليوز غشت شتنبر أكتوبر نونبر دجنبر',
      'مايو يوليو أغسطس سبتمبر نوفمبر ديسمبر',
    ].join(' '),
  ),
)

function contains(haystack: string[], needle: string[]) {
  return needle.length && haystack.some((_, i) => needle.every((word, k) => word === haystack[i + k]))
}

function matchingCourses(tokens: string[], courses: Course[]) {
  return courses.filter((c) => contains(tokens, words(c.name)))
}

interface Match {
  type: string
  course?: Course
  prefix?: string
}
export function classify(file: Entry, work: Workspace): Match | undefined {
  const chosen = file.manualType ? file.type : undefined
  if (chosen && file.course) return { type: chosen, course: work.courses.find((c) => c.id === file.course) }
  const original = parts(file.stem)
  const tokens = original.map(fold)
  const known = matchingCourses(tokens, work.courses)
  if (known.length > 1) return chosen ? { type: chosen } : undefined
  const hits: { type: string; index: number; length: number }[] = []
  for (const { type, alias } of typeAliases(work.types)) {
    const index = tokens.findIndex((_, i) => alias.every((word, k) => word === tokens[i + k]))
    if (index >= 0) hits.push({ type, index, length: alias.length })
  }
  const distinct = new Set(hits.map((h) => h.type))
  const solved = distinct.delete('solution')
  // A date is weaker evidence than an explicit TD, Cours or other category.
  // Keep dates and session labels out of the inferred course name in either order.
  tokens.forEach((word, index) => {
    if (months.has(word)) {
      hits.push({ type: 'exam', index, length: 1 })
      if (!distinct.size) distinct.add('exam')
    }
  })
  if (distinct.has('exam')) {
    const session = tokens.indexOf('session')
    if (session >= 0) hits.push({ type: 'exam', index: session, length: 1 })
  }
  if (!chosen && (distinct.size > 1 || (!distinct.size && !solved))) return
  const type = chosen || (solved ? 'solution' : [...distinct][0])
  if (known.length) return { type, course: known[0] }
  if (!hits.length) return { type }
  const cut = Math.min(...hits.map((h) => h.index))
  // Accept a short label on either side of the type and its number.
  let start = 0
  let end = cut
  if (!cut || tokens.slice(0, cut).every((token) => /^\p{N}/u.test(token))) {
    while (start < tokens.length) {
      const marker = hits.find((h) => h.index === start)
      if (marker) start += marker.length
      else if (/^\p{N}/u.test(tokens[start]) || ['de', 'du', 'des', 'd'].includes(tokens[start])) start++
      else break
    }
    if (start === tokens.length) return { type }
    end = Math.min(tokens.length, ...hits.filter((h) => h.index > start).map((h) => h.index))
  }
  const prefix = original.slice(start, end).join(' ')
  if (
    end - start > 3 ||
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
    ].includes(tokens[start])
  )
    return !chosen && cut && !distinct.has('exam') ? undefined : { type }
  return { type, prefix }
}

// Show a prediction on imports without changing their location or saved category.
export function fileType(file: Entry, work: Workspace) {
  if (file.manualType || file.course || file.type !== 'other') return file.type
  return classify(file, work)?.type ?? 'other'
}

export function exerciseNumber(stem: string) {
  const tokens = words(stem)
  const numbers = tokens.filter((word) => /^\d+$/.test(word))
  const adjacent = tokens.find(
    (word, i) =>
      /^\d+$/.test(word) && (markers.td.includes(tokens[i - 1]) || markers.exam.includes(tokens[i - 1])),
  )
  return (adjacent ?? (numbers.length === 1 ? numbers[0] : undefined))?.replace(/^0+(?=\d)/, '')
}

export function looksLikeAnswer(file: Entry) {
  if (file.manualType) return file.type === 'solution'
  return file.type === 'solution' || words(file.stem).some((token) => markers.solution.includes(token))
}

function placements(work: Workspace) {
  const tree = hierarchy(work)
  const roots = new Map((tree.children.get(null) || []).map((node) => [key(node.name), node.id]))
  const courses = [...work.courses]
  const folders = [...(work.folders || [])]
  function general(name: string) {
    let id = roots.get(key(name))
    if (!id) {
      id = crypto.randomUUID()
      folders.push({ id, name, parent: null, imported: true, autoCategory: true })
      roots.set(key(name), id)
    }
    return id
  }
  function assign(file: Entry): Entry {
    if (file.hidden || file.deferred) return file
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
          if (!nested)
            folders.push({ id: folder, name: type, parent: existing, imported: true, autoCategory: true })
          return { ...file, course: null, type, folder }
        }
        course = { id: crypto.randomUUID(), name: prefix }
        courses.push(course)
        roots.set(key(prefix), course.id)
      }
    }
    if (course) return { ...file, course: course.id, type, folder: undefined }
    return { ...file, course: null, type, folder: general(type === 'other' ? 'Others' : type) }
  }
  return { tree, courses, folders, assign, general }
}

// A label on an import is a hint for the next preview. For files already
// organized by category, update their destination immediately as well.
export function setFileType(work: Workspace, ids: string[], type?: string): Workspace {
  const selected = new Set(ids)
  const linked = !type && solutionIds(work.files)
  const { tree, courses, folders, assign } = placements(work)
  const next = changeFiles(work, (file) => {
    if (!selected.has(file.id) || (file.manualType ? file.type : undefined) === type) return file
    const edited = { ...file, manualType: type ? true : undefined, type: type ?? 'other' }
    const folder = file.folder && tree.nodes.get(file.folder)
    if (folder) {
      // Earlier sessions did not tag suggested folders. Leave real imports
      // alone when their original path already used this folder.
      const previous = file.type === 'other' ? 'Others' : file.type
      if (
        folder.autoCategory ||
        (folder.imported && folder.name === previous && file.path !== tree.path(folder.id) + '/' + file.name)
      )
        return assign(edited)
    }
    if (linked && (file.course || file.linkedTo || linked.has(file.id)))
      edited.type = classify(edited, work)?.type ?? 'other'
    if (file.course && file.type !== edited.type) edited.folder = undefined
    return edited
  })
  return next === work ? work : { ...next, courses, folders }
}

export function organizeByName(work: Workspace): Workspace {
  const { courses, folders, assign, general } = placements(work)
  const linkedQuestions = solutionIds(work.files)
  const pinned = new Set(work.pins)
  const files = work.files.map((file) => {
    const next = assign(file)
    if (linkedQuestions.has(file.id) && !isExercise(next)) return { ...file }
    return next
  })
  // A labeled scan may mention a course first identified by a later file.
  // Only assign it when that course is unambiguous across the entire import.
  if (courses.length > work.courses.length) {
    for (const file of files) {
      if (!file.manualType || file.course || file.hidden || file.deferred) continue
      const matches = matchingCourses(words(file.stem), courses)
      if (matches.length === 1) {
        file.course = matches[0].id
        file.folder = undefined
      }
    }
  }
  const byId = new Map(files.map((f) => [f.id, f]))
  // Preserve existing links. Require a unique base name, allowing the course
  // on either side of the exercise and any recognized solution marker.
  const exercises = new Map<string, Entry[]>()
  const courseWords = new Map(courses.map((c) => [c.id, words(c.name)]))
  const matchKey = (file: Entry) => {
    const base = words(file.stem).filter((word) => !markers.solution.includes(word))
    const course = file.course && courseWords.get(file.course)
    if (course && course.every((word, i) => base[i] === word)) base.splice(0, course.length)
    else if (course && course.every((word, i) => base[base.length - course.length + i] === word))
      base.splice(-course.length)
    return JSON.stringify([file.course, ...base])
  }
  for (const file of files) {
    if (file.hidden || file.deferred || !isExercise(file)) continue
    const k = matchKey(file)
    exercises.set(k, [...(exercises.get(k) || []), file])
  }
  for (const answer of files) {
    if (answer.hidden || answer.deferred) continue
    if (answer.linkedTo) {
      const question = byId.get(answer.linkedTo)
      if (!question || !isExercise(question)) continue
      answer.course = question.course
      answer.type = 'solution'
      answer.folder = question.course ? undefined : general('solution')
    } else if (answer.type === 'solution' && !pinned.has(answer.id)) {
      const matches = exercises.get(matchKey(answer))
      if (matches?.length === 1 && !pinned.has(matches[0].id) && !linkedQuestions.has(matches[0].id))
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
