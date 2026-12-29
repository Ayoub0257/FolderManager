import { init, type WrappedPdfiumModule } from '@embedpdf/pdfium'
import wasmUrl from '@embedpdf/pdfium/pdfium.wasm?url'
import type { ImportRequest, PdfImport } from './pdfImport'

// Check the permissions granted for this particular login. Revision 2 has
// no separate assembly flag, so it requires permission to modify the PDF.
function mayImport(pdf: WrappedPdfiumModule, source: number) {
  const revision = pdf.FPDF_GetSecurityHandlerRevision(source)
  const permissions = pdf.FPDF_GetDocPermissions(source)
  const copy = 1 << 4
  const assemble = revision >= 3 ? 1 << 10 : 1 << 3
  return !!(permissions & copy) && !!(permissions & assemble)
}

function writePages(pdf: WrappedPdfiumModule, source: number): PdfImport {
  const count = pdf.FPDF_GetPageCount(source)
  if (!count) return { issue: 'invalid' }
  const out = pdf.FPDF_CreateNewDocument()
  if (!out) return { issue: 'failed' }
  const writer = pdf.PDFiumExt_OpenFileWriter()
  const heap = pdf.pdfium.wasmExports
  let dest = 0
  try {
    if (
      !writer ||
      !pdf.FPDF_ImportPages(out, source, '1-' + count, 0) ||
      pdf.FPDF_GetPageCount(out) !== count ||
      !pdf.FPDF_SaveAsCopy(out, writer, 0)
    )
      return { issue: 'failed' }
    const size = pdf.PDFiumExt_GetFileWriterSize(writer)
    if (size <= 0) return { issue: 'failed' }
    dest = heap.malloc(size)
    if (!dest || pdf.PDFiumExt_GetFileWriterData(writer, dest, size) !== size) return { issue: 'failed' }
    return { bytes: pdf.pdfium.HEAPU8.slice(dest, dest + size), count }
  } finally {
    if (dest) heap.free(dest)
    if (writer) pdf.PDFiumExt_CloseFileWriter(writer)
    pdf.FPDF_CloseDocument(out)
  }
}

async function read({ blob, password }: ImportRequest): Promise<PdfImport> {
  const response = await fetch(wasmUrl)
  if (!response.ok) return { issue: 'failed' }
  const pdf = await init({ wasmBinary: await response.arrayBuffer() })
  pdf.PDFiumExt_Init()
  const heap = pdf.pdfium.wasmExports
  let data = 0
  let source = 0
  try {
    data = heap.malloc(blob.size)
    if (!data) return { issue: 'failed' }
    const bytes = new Uint8Array(await blob.arrayBuffer())
    pdf.pdfium.HEAPU8.set(bytes, data)
    source = pdf.FPDF_LoadMemDocument(data, blob.size, password)
    if (!source) {
      switch (pdf.FPDF_GetLastError()) {
        case 3:
          return { issue: 'invalid' }
        case 4:
          return { issue: 'password' }
        case 5:
          return { issue: 'unsupported' }
        default:
          return { issue: 'failed' }
      }
    }
    if (!mayImport(pdf, source)) return { issue: 'owner' }
    return writePages(pdf, source)
  } finally {
    if (source) pdf.FPDF_CloseDocument(source)
    if (data) heap.free(data)
    pdf.FPDF_DestroyLibrary()
  }
}

self.onmessage = async ({ data }: MessageEvent<ImportRequest>) => {
  const result = await read(data).catch((): PdfImport => ({ issue: 'failed' }))
  self.postMessage(result, { transfer: 'bytes' in result ? [result.bytes.buffer] : [] })
}
