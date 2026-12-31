export interface Entry {
  id: string
  name: string
  path: string
  blob: Blob
  stem: string
  ext: string
  rotation: number
  linkedTo?: string
  hash?: string
  hidden?: boolean
  deferred?: boolean
  course: string | null
  type: string
  // An explicit choice (including Other) takes priority over filename suggestions.
  manualType?: boolean
  folder?: string
}

export interface Course {
  id: string
  name: string
  parent?: string | null
}
export interface Folder {
  id: string
  name: string
  parent: string | null
  imported?: boolean
  autoCategory?: boolean
}
export interface Workspace {
  sample?: boolean
  pins?: string[]
  files: Entry[]
  courses: Course[]
  types: string[]
  folders?: Folder[]
}
export const empty = (): Workspace => ({
  files: [],
  courses: [],
  types: ['cours', 'td', 'solution', 'exam', 'other'],
})

export function entry(name: string, blob: Blob, path = name): Entry {
  const dot = name.lastIndexOf('.')
  const ext = dot > 0 ? name.slice(dot) : ''
  return {
    id: crypto.randomUUID(),
    name,
    path,
    blob,
    ext,
    stem: name.slice(0, name.length - ext.length),
    rotation: 0,
    course: null,
    type: 'other',
  }
}
export function kind(file: Entry) {
  switch (file.ext.toLowerCase()) {
    case '.pdf':
      return 'pdf'
    case '.jpeg':
    case '.jpg':
    case '.png':
    case '.webp':
      return 'image'
    default:
      return 'other'
  }
}
export const newName = (file: Entry) => file.stem + file.ext
export const fileSize = (files: Entry[]) => files.reduce((total, f) => total + f.blob.size, 0)
export const key = (name: string) => name.normalize('NFC').toLowerCase()
