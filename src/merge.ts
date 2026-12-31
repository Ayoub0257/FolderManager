import { fingerprint } from './duplicates'
import { type Entry, kind, entry } from './model'
import { collectionParts, openPdf, pdfInfo } from './pdf'
import { importPdf, type ImportIssue } from './pdfImport'
import { t } from './text'
import type { PDFDocument, PDFPage } from 'pdf-lib'

export interface Sheet {
  id: string
  file: Entry
  page: number
}

export type MergeInput = { file: Entry; count: number; issue?: ImportIssue }

// These input copies live in the merge dialog only. Nothing is written to the
// workspace until the user has reviewed the order and created the final PDF.
export async function preparePdf(file: Entry, password: string, signal?: AbortSignal): Promise<MergeInput> {
  const result = await importPdf(file.blob, password, signal)
  if ('issue' in result) return { file, count: 0, issue: result.issue }
  const blob = new Blob([result.bytes], { type: 'application/pdf' })
  return { file: { ...file, blob }, count: result.count }
}

export async function inspectFile(file: Entry, signal: AbortSignal, nested = false): Promise<MergeInput[]> {
  signal.throwIfAborted()
  if (kind(file) === 'image') return [{ file, count: 1 }]
  if (kind(file) !== 'pdf') throw new Error(t.supported)
  const doc = await openPdf(file.blob).catch(() => undefined)
  if (!doc) return [await preparePdf(file, '', signal)]
  try {
    const info = await pdfInfo(doc)
    if (info.encrypted || (await doc.getPermissions()) !== null) return [await preparePdf(file, '', signal)]
    if (!info.collection) return [{ file, count: doc.numPages }]
    if (nested) throw new Error(t.collectionNested)
    const inputs: MergeInput[] = []
    for (const { filename, content } of await collectionParts(doc)) {
      const part = entry(filename, new Blob([content], { type: 'application/pdf' }))
      inputs.push(...(await inspectFile(part, signal, true)))
    }
    return inputs
  } finally {
    await doc.loadingTask.destroy()
  }
}

export function makeSheets(inputs: MergeInput[]): Sheet[] {
  if (inputs.some((input) => input.issue || !input.count)) throw new Error(t.mergeError)
  return inputs.flatMap(({ file, count }) =>
    Array.from({ length: count }, (_, index) => ({
      id: file.id + '-' + (index + 1),
      file,
      page: index + 1,
    })),
  )
}

async function asPng(blob: Blob) {
  const image = await createImageBitmap(blob)
  const canvas = document.createElement('canvas')
  try {
    canvas.width = image.width
    canvas.height = image.height
    canvas.getContext('2d')!.drawImage(image, 0, 0)
    const png = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((value) => (value ? resolve(value) : reject())),
    )
    return await png.arrayBuffer()
  } finally {
    image.close()
    canvas.width = canvas.height = 0
  }
}

async function imagePage(doc: PDFDocument, file: Entry) {
  const ext = file.ext.toLowerCase()
  let asset
  if (ext === '.png') asset = await doc.embedPng(await file.blob.arrayBuffer())
  else if (ext === '.webp') asset = await doc.embedPng(await asPng(file.blob))
  else asset = await doc.embedJpg(await file.blob.arrayBuffer())
  const { width, height } = asset.scale(Math.min(1, 14400 / Math.max(asset.width, asset.height)))
  const page = doc.addPage([width, height])
  page.drawImage(asset, { x: 0, y: 0, width, height })
  return page
}

// Copy pages directly, keeping original PDF text and vector graphics.
async function mergePages(sheets: Sheet[]) {
  const { degrees, PDFDocument } = await import('pdf-lib')
  const output = await PDFDocument.create()
  // Copy a source's pages together so shared fonts and images are embedded just once.
  const pages = new Map<string, PDFPage>()
  const groups = new Map<string, Sheet[]>()
  for (const sheet of sheets) {
    if (kind(sheet.file) !== 'pdf') continue
    const group = groups.get(sheet.file.id) || []
    group.push(sheet)
    groups.set(sheet.file.id, group)
  }
  for (const group of groups.values()) {
    const file = group[0].file
    async function copy(blob: Blob) {
      const source = await PDFDocument.load(await blob.arrayBuffer(), { throwOnInvalidObject: true })
      if (source.getPages().length !== group.length) throw new Error(t.mergeCopyError)
      const copies = await output.copyPages(
        source,
        group.map((sheet) => sheet.page - 1),
      )
      group.forEach((sheet, i) => pages.set(sheet.id, copies[i]))
    }
    try {
      await copy(file.blob)
    } catch {
      // Some PDFs open in viewers but have an unusual object or page tree.
      // Try the independent importer and verify that it kept every page.
      const retry = await preparePdf(file, '')
      if (retry.issue) throw new Error(file.name + ' — ' + t.importIssues[retry.issue])
      try {
        await copy(retry.file.blob)
      } catch {
        throw new Error(file.name + ' — ' + t.mergeCopyError)
      }
    }
  }
  for (const { file, id } of sheets) {
    try {
      const source = pages.get(id)
      const added = source ? output.addPage(source) : await imagePage(output, file)
      if (file.rotation) added.setRotation(degrees((added.getRotation().angle + file.rotation) % 360))
    } catch {
      throw new Error(file.name + ' — ' + (kind(file) === 'pdf' ? t.mergeCopyError : t.brokenImage))
    }
  }
  return output
}

async function resultFile(output: PDFDocument, name: string, first: Entry) {
  const blob = new Blob([new Uint8Array(await output.save())], { type: 'application/pdf' })
  return fingerprint({
    ...entry(name + '.pdf', blob),
    course: first.course,
    type: first.type,
    folder: first.folder,
  })
}

export async function combine(files: Entry[], sheets: Sheet[], name: string) {
  return resultFile(await mergePages(sheets), name, files[0])
}
