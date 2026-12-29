import { key, type Course, type Entry, type Folder, type Workspace } from './model'
import { invalidChars, nameError, reserved, type Destination } from './organize'
import { t } from './text'

export const loose = 'unsorted'
export const typeId = (course: string, type: string) => course + '/' + type
export const locationOf = (file: Entry) =>
  file.folder || (file.course ? typeId(file.course, file.type) : loose)
export interface Branch extends Folder {
  course?: Course
  type?: string
  owner?: string
}

// Course/type destinations also have stable IDs, so renaming a parent never rewrites source paths.
export function hierarchy(work: Workspace) {
  const nodes = new Map<string, Branch>()
  nodes.set(loose, { id: loose, name: 'Unsorted', parent: null })
  for (const course of work.courses) {
    nodes.set(course.id, { ...course, parent: course.parent || null, course })
    for (const type of work.types) {
      const id = typeId(course.id, type)
      nodes.set(id, { id, name: type, parent: course.id, owner: course.id, type })
    }
  }
  for (const folder of work.folders || []) nodes.set(folder.id, { ...nodes.get(folder.id), ...folder })
  const children = new Map<string | null, Branch[]>()
  const direct = new Map<string, Entry[]>()
  const counts = new Map<string, number>()
  const paths = new Map<string, string>()
  function lineage(id: string | null) {
    const chain: Branch[] = []
    const seen = new Set<string>()
    while (id && !seen.has(id)) {
      const node = nodes.get(id)
      if (!node) break
      seen.add(id)
      chain.unshift(node)
      id = node.parent
    }
    return chain
  }
  function path(id: string) {
    if (!paths.has(id))
      paths.set(
        id,
        lineage(id)
          .map((n) => n.name)
          .join('/'),
      )
    return paths.get(id) || 'Unsorted'
  }
  function within(folder: string, ancestor: string) {
    return lineage(folder).some((n) => n.id === ancestor)
  }
  function destination(id: string, exact = false): Destination {
    const node = nodes.get(id)
    if (!node || id === loose) return { course: null, folder: undefined }
    if (node.course) return { course: id, folder: exact ? id : undefined }
    if (node.type) return { course: node.owner!, type: node.type, folder: undefined }
    const parents = lineage(id).reverse()
    const course = parents.find((n) => n.course)?.id || null
    const type = parents.find((n) => n.type)?.type
    return { course, folder: id, ...(type ? { type } : {}) }
  }
  for (const node of nodes.values()) {
    const siblings = children.get(node.parent) || []
    siblings.push(node)
    children.set(node.parent, siblings)
  }
  for (const file of work.files) {
    if (file.hidden) continue
    const id = locationOf(file)
    const items = direct.get(id) || []
    items.push(file)
    direct.set(id, items)
    for (const parent of lineage(id)) counts.set(parent.id, (counts.get(parent.id) || 0) + 1)
  }
  const sorted = [...nodes.values()].sort((a, b) =>
    path(a.id).localeCompare(path(b.id), undefined, { numeric: true }),
  )
  return { nodes, children, counts, direct, sorted, lineage, path, within, destination }
}

export type Hierarchy = ReturnType<typeof hierarchy>
export function folderError(tree: Hierarchy, name: string, parent: string | null, id?: string) {
  if (id && parent && tree.within(parent, id)) return t.loop
  return nameError(
    name,
    (tree.children.get(parent) || []).filter((n) => n.id !== id).map((n) => n.name),
  )
}

export function storeFolder(work: Workspace, folder: Folder): Workspace {
  if (work.courses.some((c) => c.id === folder.id)) {
    return {
      ...work,
      courses: work.courses.map((c) =>
        c.id === folder.id ? { ...c, name: folder.name, parent: folder.parent } : c,
      ),
    }
  }
  return { ...work, folders: [...(work.folders || []).filter((f) => f.id !== folder.id), folder] }
}

export function relocate(work: Workspace, node: Branch, parent: string | null) {
  const changed = storeFolder(work, { id: node.id, name: node.name, parent })
  const tree = hierarchy(changed)
  return {
    ...changed,
    files: changed.files.map((file) => {
      if (!file.folder || !tree.within(file.folder, node.id)) return file
      return { ...file, ...tree.destination(file.folder, true) }
    }),
  }
}

export function deleteCourse(work: Workspace, id: string) {
  const removed = new Set([id, ...work.types.map((type) => typeId(id, type))])
  const rootNames = new Set(
    (hierarchy(work).children.get(null) || []).filter((n) => !removed.has(n.id)).map((n) => key(n.name)),
  )
  function keepChild<T extends Course>(node: T): T {
    if (!node.parent || !removed.has(node.parent)) return node
    let name = node.name
    for (let i = 2; rootNames.has(key(name)); i++) name = node.name.slice(0, 240) + ' (' + i + ')'
    rootNames.add(key(name))
    return { ...node, name, parent: null }
  }
  return {
    ...work,
    courses: work.courses.filter((c) => c.id !== id).map(keepChild),
    folders: work.folders?.filter((f) => !removed.has(f.id)).map(keepChild),
    files: work.files.map((f) => (f.course === id ? { ...f, course: null, folder: undefined } : f)),
  }
}

// Recreate each imported directory once, without changing the file's original path or bytes.
export function includeFiles(work: Workspace, added: Entry[], priorIds?: Map<string, string>) {
  const folders = [...(work.folders || [])]
  const tree = hierarchy(work)
  const index = new Map([...tree.nodes.values()].map((f) => [JSON.stringify([f.parent, key(f.name)]), f.id]))
  const imported = added.map((file) => {
    let parent: string | null = null
    for (const part of file.path.split('/').slice(0, -1)) {
      let name =
        part
          .normalize('NFC')
          .replace(invalidChars, '_')
          .replace(/[ .]+$/, '') || '_'
      if (reserved.test(name)) name = '_' + name
      const k: string = JSON.stringify([parent, key(name)])
      let id = index.get(k)
      if (!id) {
        id = priorIds?.get(k) || crypto.randomUUID()
        priorIds?.set(k, id)
        folders.push({ id, parent, name, imported: true })
        index.set(k, id)
      }
      parent = id
    }
    if (!parent) return file
    return tree.nodes.has(parent)
      ? { ...file, ...tree.destination(parent, true) }
      : { ...file, folder: parent }
  })
  return { ...work, files: [...work.files, ...imported], folders }
}
