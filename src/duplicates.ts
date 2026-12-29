import type { Entry, Workspace } from './model'

export async function digest(bytes: ArrayBuffer) {
  const data = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(data), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

export async function fingerprint(file: Entry): Promise<Entry> {
  return { ...file, hash: await digest(await file.blob.arrayBuffer()) }
}

// Keep import order independent of the current display sort.
export function copies(files: Entry[]) {
  const seen = new Map<string, Entry>()
  const result = new Map<string, Entry>()
  for (const file of files) {
    if (!file.hash) continue
    const first = seen.get(file.hash)
    if (first) result.set(file.id, first)
    else seen.set(file.hash, file)
  }
  return result
}

export function visibility(work: Workspace, ids: string[], hidden: boolean) {
  const selected = new Set(ids)
  return { ...work, files: work.files.map((f) => (selected.has(f.id) ? { ...f, hidden } : f)) }
}

export function promoteFirst(work: Workspace) {
  const duplicates = copies(work.files)
  return visibility(
    work,
    work.files.filter((f) => f.hidden && !duplicates.has(f.id)).map((f) => f.id),
    false,
  )
}
