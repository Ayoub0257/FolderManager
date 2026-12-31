import { key, newName, type Workspace } from './model'
import { invalidChars, reserved } from './organize'
import { hierarchy, locationOf } from './folders'

function shorten(value: string, length: number) {
  // Avoid splitting a surrogate pair at Windows' component length limit.
  return value.slice(0, length).replace(/[\uD800-\uDBFF]$/, '')
}

function safe(value: string) {
  const name = value.replace(invalidChars, '_').replace(/[ .]+$/, '')
  return (reserved.test(name) ? '_' : '') + (name || '_')
}

export function plan(work: Workspace) {
  const tree = hierarchy(work)
  const used = new Set(tree.sorted.map((n) => key(tree.path(n.id))))
  const trayName = 'Decide later'
  let tray = trayName
  for (let i = 2; used.has(key(tray)); i++) tray = trayName + ' (' + i + ')'
  return work.files.map((file) => {
    const folder = file.deferred ? tray : tree.path(locationOf(file))
    const stem = safe(file.stem)
    const ext = file.ext.replace(invalidChars, '_').replace(/[ .]+$/, '')
    let path = ''
    let i = 1
    do {
      const suffix = i === 1 ? '' : ' (' + i + ')'
      const ending = shorten(ext, 254 - suffix.length)
      path = folder + '/' + shorten(stem, 255 - ending.length - suffix.length) + suffix + ending
      i++
    } while (used.has(key(path)))
    used.add(key(path))
    return { file, folder, path, adjusted: path !== folder + '/' + newName(file) }
  })
}

export async function download(
  entries: ReturnType<typeof plan>,
  name: string,
  progress: (n: number) => void,
) {
  const { default: JSZip } = await import('jszip')
  const zip = new JSZip()
  for (const { file, path } of entries) zip.file(path, file.blob, { createFolders: false })
  const blob = await zip.generateAsync({ type: 'blob', streamFiles: true }, (info) =>
    progress(Math.floor(info.percent)),
  )
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = name
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 15000)
}
