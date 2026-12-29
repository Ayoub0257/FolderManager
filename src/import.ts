import { digest } from './duplicates'
import { entry, type Entry } from './model'

export type Source = { file: File; path: string }
export const picked = (files: FileList) =>
  Array.from(files, (file) => ({ file, path: file.webkitRelativePath || file.name }))

async function walk(node: FileSystemEntry, out: Source[]) {
  if (node.isFile) {
    const file = await new Promise<File>((resolve, reject) =>
      (node as FileSystemFileEntry).file(resolve, reject),
    )
    out.push({ file, path: node.fullPath.slice(1) })
  } else {
    const reader = (node as FileSystemDirectoryEntry).createReader()
    // Chromium returns up to 100 entries per read.
    while (true) {
      const children = await new Promise<FileSystemEntry[]>((resolve, reject) =>
        reader.readEntries(resolve, reject),
      )
      if (!children.length) break
      for (const child of children) await walk(child, out)
    }
  }
}

export async function dropped(data: DataTransfer) {
  const nodes = Array.from(data.items, (i) => i.webkitGetAsEntry?.()).filter((n) => !!n)
  if (!nodes.length) return picked(data.files)
  const out: Source[] = []
  for (const node of nodes) await walk(node, out)
  return out
}

export async function readFiles(sources: Source[], progress: (n: number) => void) {
  const result: Entry[] = []
  for (const { file, path } of sources) {
    try {
      // Snapshot the bytes so later edits to the original cannot affect this session.
      const bytes = await file.arrayBuffer()
      result.push({
        ...entry(file.name, new Blob([bytes], { type: file.type }), path),
        hash: await digest(bytes),
      })
    } catch {
      /* Surface skipped files together after the import. */
    }
    progress(result.length)
  }
  return result
}
