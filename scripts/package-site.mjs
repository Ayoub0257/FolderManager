import { readFile, readdir, writeFile } from 'node:fs/promises'
import { join, sep } from 'node:path'
import JSZip from 'jszip'

const zip = new JSZip()
for (const entry of await readdir('dist', { recursive: true, withFileTypes: true })) {
  if (!entry.isFile()) continue
  const relative = join(entry.parentPath, entry.name).split(sep).slice(1).join('/')
  zip.file(relative, await readFile(join(entry.parentPath, entry.name)))
}
await writeFile(
  'Coursefold-site.zip',
  await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }),
)
