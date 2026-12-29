export type ImportIssue = 'password' | 'owner' | 'invalid' | 'unsupported' | 'failed'
export type PdfImport = { issue: ImportIssue } | { bytes: Uint8Array<ArrayBuffer>; count: number }
export type ImportRequest = { blob: Blob; password: string }

// Only start PDFium when the usual PDF.js/pdf-lib path cannot handle a file.
// A single-use worker keeps credentials and the native heap out of the session.
export function importPdf(blob: Blob, password: string, signal?: AbortSignal): Promise<PdfImport> {
  return new Promise((resolve, reject) => {
    signal?.throwIfAborted()
    const worker = new Worker(new URL('./pdfImport.worker.ts', import.meta.url), { type: 'module' })
    function finish() {
      signal?.removeEventListener('abort', cancel)
      worker.terminate()
    }
    function cancel() {
      finish()
      reject(signal?.reason)
    }
    signal?.addEventListener('abort', cancel, { once: true })
    worker.onmessage = ({ data }: MessageEvent<PdfImport>) => {
      finish()
      resolve(data)
    }
    worker.onerror = worker.onmessageerror = () => {
      finish()
      resolve({ issue: 'failed' })
    }
    worker.postMessage({ blob, password } satisfies ImportRequest)
  })
}
