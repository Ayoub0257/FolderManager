import type { PDFDocumentProxy, PDFWorker } from 'pdfjs-dist'
// Emit a .js worker. Some Windows static servers serve .mjs as plain text.
import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?worker&url'
import { t } from './text'

export function pdfError(error: unknown): 'collectionReadError' | 'password' | 'broken' | 'pdfReadError' {
  if (error instanceof Error) {
    if (error.name === 'CollectionError') return 'collectionReadError'
    if (error.name === 'PasswordException') return 'password'
    if (error.name === 'InvalidPDFException') return 'broken'
  }
  return 'pdfReadError'
}

// Keep rapid thumbnail churn from spawning one worker per file.
let previewWorker: PDFWorker | undefined
let thumbnailWorker: PDFWorker | undefined

export async function openPdf(blob: Blob | Uint8Array, thumbnail = false) {
  const pdfjs = await import('pdfjs-dist')
  pdfjs.GlobalWorkerOptions.workerSrc = worker
  const base = new URL('pdfjs/', document.baseURI).href
  const task = pdfjs.getDocument({
    worker: thumbnail
      ? (thumbnailWorker ??= new pdfjs.PDFWorker())
      : (previewWorker ??= new pdfjs.PDFWorker()),
    data: blob instanceof Blob ? await blob.arrayBuffer() : blob,
    cMapUrl: base + 'cmaps/',
    cMapPacked: true,
    standardFontDataUrl: base + 'standard_fonts/',
    wasmUrl: base + 'wasm/',
    iccUrl: base + 'iccs/',
  })
  try {
    const doc = await task.promise
    if (!doc.numPages) throw Error()
    return doc
  } catch (err) {
    await task.destroy()
    throw err
  }
}

// Only open attachments automatically in Coursefold's own collection format.
// Thumbnails use the cover, and ordinary PDFs never load their attachments.
export const collectionCreator = 'Coursefold PDF collection v1'
export async function pdfInfo(doc: PDFDocumentProxy) {
  const meta = await doc.getMetadata().catch(() => undefined)
  const info = meta?.info as { Creator?: string; EncryptFilterName?: string } | undefined
  return { collection: info?.Creator === collectionCreator, encrypted: !!info?.EncryptFilterName }
}

export interface Reading {
  parts: { title: string; start: number }[]
  numPages: number
  getPage: PDFDocumentProxy['getPage']
  destroy: () => Promise<void>
}

// Older sessions can contain Coursefold collections. Always inspect each original
// PDF separately for a merge instead of importing just the index page.
export async function collectionParts(doc: PDFDocumentProxy) {
  const attachments = await doc.getAttachments()
  if (
    !attachments?.size ||
    [...attachments.values()].some(({ filename }) => !/^\d+ - .+\.pdf$/i.test(filename))
  )
    throw new DOMException(t.collectionReadError, 'CollectionError')
  // PDF.js 6 loads attachment bytes separately from the catalog.
  const ordered = []
  for (const id of [...attachments.keys()].sort()) {
    const { filename, content: embedded } = attachments.get(id)!
    const content = embedded ?? (await doc.getAttachmentContent(id))
    if (!content) throw new DOMException(t.collectionReadError, 'CollectionError')
    ordered.push({ filename, content: content.slice() })
  }
  return ordered
}

export async function openReading(blob: Blob, signal: AbortSignal): Promise<Reading> {
  const cover = await openPdf(blob)
  if (!(await pdfInfo(cover)).collection)
    return {
      parts: [],
      numPages: cover.numPages,
      getPage: (n) => cover.getPage(n),
      destroy: () => cover.loadingTask.destroy(),
    }

  const files: PDFDocumentProxy[] = []
  const parts: Reading['parts'] = []
  let numPages = 0
  const destroy = async () => {
    await Promise.all(files.map((doc) => doc.loadingTask.destroy()))
  }
  try {
    for (const { filename, content } of await collectionParts(cover)) {
      if (signal.aborted) throw signal.reason
      // Each PDF is opened independently with its own normal viewing permissions.
      const source = await openPdf(content)
      files.push(source)
      parts.push({ title: filename, start: numPages + 1 })
      numPages += source.numPages
    }
    return {
      parts,
      numPages,
      getPage(n) {
        const i = parts.findLastIndex((part) => part.start <= n)
        return files[i].getPage(n - parts[i].start + 1)
      },
      destroy,
    }
  } catch (err) {
    await destroy()
    if (err instanceof Error && err.name === 'PasswordException') throw err
    throw new DOMException(t.collectionReadError, 'CollectionError')
  } finally {
    await cover.loadingTask.destroy()
  }
}

export async function paint(
  doc: Pick<PDFDocumentProxy, 'getPage'>,
  pageNumber: number,
  canvas: HTMLCanvasElement,
  width: number,
  rotation: number,
  signal: AbortSignal,
) {
  const page = await doc.getPage(pageNumber)
  if (signal.aborted) return
  const opts = { scale: 1, rotation: page.rotate + rotation }
  const unit = page.getViewport(opts)
  const scale = Math.min(width / unit.width, Math.sqrt(12582912 / (unit.width * unit.height)))
  const viewport = page.getViewport({ ...opts, scale })
  canvas.width = Math.ceil(viewport.width)
  canvas.height = Math.ceil(viewport.height)
  const task = page.render({ canvas, viewport })
  signal.addEventListener('abort', () => task.cancel(), { once: true })
  await task.promise
  page.cleanup()
}

// Bound concurrent thumbnail decoders even during rapid scrolling.
const queue: Array<() => Promise<void>> = []
let active = 0
function pump() {
  while (active < 3 && queue.length) {
    active++
    queue.shift()!().finally(() => {
      active--
      pump()
    })
  }
}
export function enqueue(job: () => Promise<void>) {
  queue.push(job)
  pump()
}
