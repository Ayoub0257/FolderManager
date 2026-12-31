import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import {
  ChevronLeft,
  ChevronRight,
  File,
  FileWarning,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  RotateCw,
  Eye,
  FileSearch,
} from 'lucide-react'
import { type Entry, kind, newName } from './model'
import { t } from './text'
import { Tool } from './UI'
import { SunDim } from 'lucide-react'
import { enqueue, openPdf, openReading, paint, pdfError, type Reading } from './pdf'

function useVisible<T extends HTMLElement>(ref: RefObject<T | null>, margin = 240) {
  const [visible, set] = useState(false)
  useEffect(() => {
    const observer = new IntersectionObserver(([item]) => set(item.isIntersecting), {
      rootMargin: margin + 'px',
    })
    observer.observe(ref.current!)
    return () => observer.disconnect()
  }, [ref, margin])
  return visible
}

function useImage(blob: Blob | null) {
  const [url, set] = useState<string>()
  useEffect(() => {
    if (!blob) {
      set(undefined)
      return
    }
    const src = URL.createObjectURL(blob)
    set(src)
    return () => URL.revokeObjectURL(src)
  }, [blob])
  return blob ? url : undefined
}

export function Thumbnail({ file, page = 1 }: { file: Entry; page?: number }) {
  const box = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const visible = useVisible(box, 100)
  const type = kind(file)
  const src = useImage(type === 'image' && visible ? file.blob : null)
  const [failed, fail] = useState(false)
  useEffect(() => {
    if (type !== 'pdf' || !visible || failed) return
    // A thumbnail can be scrolled away before its turn.
    const controller = new AbortController()
    enqueue(async () => {
      if (controller.signal.aborted) return
      let doc: PDFDocumentProxy | undefined
      try {
        doc = await openPdf(file.blob, true)
        if (!controller.signal.aborted)
          await paint(doc, page, canvas.current!, 150, file.rotation, controller.signal)
      } catch {
        if (!controller.signal.aborted) fail(true)
      } finally {
        await doc?.loadingTask.destroy()
      }
    })
    return () => controller.abort()
  }, [visible, type, file.blob, file.rotation, page, failed])
  return (
    <div ref={box} className="thumb">
      {failed ? (
        <FileWarning />
      ) : type === 'pdf' ? (
        <canvas ref={canvas} />
      ) : type === 'image' ? (
        <img
          alt=""
          draggable={false}
          src={src}
          loading="lazy"
          decoding="async"
          onError={() => fail(true)}
          style={{ transform: 'rotate(' + file.rotation + 'deg)' }}
        />
      ) : (
        <File />
      )}
    </div>
  )
}

function Paper({
  doc,
  num,
  width,
  rotation,
  error,
}: {
  doc: Reading
  num: number
  width: number
  rotation: number
  error: (msg: ReturnType<typeof pdfError>) => void
}) {
  const box = useRef<HTMLDivElement>(null)
  const ref = useRef<HTMLCanvasElement>(null)
  const visible = useVisible(box)
  const [ratio, setRatio] = useState(1 / Math.SQRT2)
  useEffect(() => {
    if (!visible) return
    const canvas = ref.current!
    const ctrl = new AbortController()
    const timer = setTimeout(async () => {
      try {
        await paint(doc, num, canvas, width * Math.max(1.5, devicePixelRatio), rotation, ctrl.signal)
        if (!ctrl.signal.aborted) setRatio(canvas.width / canvas.height)
      } catch (err) {
        if (!ctrl.signal.aborted) error(pdfError(err))
      }
    }, 45)
    return () => {
      clearTimeout(timer)
      ctrl.abort()
      canvas.width = canvas.height = 0
    }
  }, [doc, num, width, rotation, visible, error])
  return (
    <div ref={box} className="paper" style={{ width, aspectRatio: ratio }} data-page={num}>
      <canvas ref={ref} />
    </div>
  )
}

function Content({ file, zoom }: { file: Entry; zoom: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const [width, size] = useState(0)
  const [doc, setDoc] = useState<Reading>()
  const [error, fail] = useState<ReturnType<typeof pdfError> | 'brokenImage'>()
  const [page, setPage] = useState(1)
  const [ratio, aspect] = useState(1)
  const type = kind(file)
  const src = useImage(type === 'image' ? file.blob : null)
  const sideways = file.rotation % 180 !== 0
  useEffect(() => {
    const observer = new ResizeObserver(([box]) => size(Math.max(50, box.contentRect.width)))
    observer.observe(ref.current!)
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    if (type !== 'pdf') return
    const controller = new AbortController()
    let pdf: Reading | undefined
    openReading(file.blob, controller.signal)
      .then((d) => {
        if (!controller.signal.aborted) {
          pdf = d
          setDoc(d)
        } else void d.destroy()
      })
      .catch((err) => {
        if (!controller.signal.aborted) fail(pdfError(err))
      })
    return () => {
      controller.abort()
      void pdf?.destroy()
    }
  }, [file.blob, type])
  const w = Math.round((width * zoom) / 100)
  const part = doc?.parts.findLast((part) => part.start <= page)
  function go(n: number) {
    const scroll = ref.current!
    const el = scroll.querySelector<HTMLElement>('[data-page="' + n + '"]')
    if (el) {
      scroll.scrollTop = el.offsetTop - 20
      setPage(n)
    }
  }
  return (
    <>
      <div
        ref={ref}
        className="viewer"
        onScroll={(e) => {
          if (!doc) return
          const el = e.currentTarget
          const at = el.scrollTop + el.clientHeight * 0.4
          let num = 1
          for (const sheet of el.querySelectorAll<HTMLElement>('.paper')) {
            if (sheet.offsetTop > at) break
            num = Number(sheet.dataset.page)
          }
          setPage(num)
        }}
      >
        {type === 'other' || error ? (
          <div className="blank">
            <FileWarning size={30} />
            <h3 dir="auto">{type === 'other' ? t.noPreview : file.name}</h3>
            <p>{error ? t[error] : t.unavailable}</p>
          </div>
        ) : doc ? (
          Array.from({ length: doc.numPages }, (_, i) => (
            <Paper key={i} num={i + 1} doc={doc} width={w} rotation={file.rotation} error={fail} />
          ))
        ) : type === 'image' ? (
          <div className="picture" style={{ width: w, height: sideways ? w * ratio : w / ratio }}>
            <img
              alt={newName(file)}
              draggable={false}
              src={src}
              onLoad={(e) => aspect(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight)}
              onError={() => fail('brokenImage')}
              style={{
                width: sideways ? w * ratio : w,
                transform: 'translate(-50%, -50%) rotate(' + file.rotation + 'deg)',
              }}
            />
          </div>
        ) : (
          <div className="loader" />
        )}
      </div>
      {doc && doc.numPages > 1 && !error && (
        <div className="pager">
          {part && (
            <select
              className="part-picker"
              aria-label={t.collectionPart}
              title={part.title}
              value={part.start}
              onChange={(e) => go(Number(e.target.value))}
            >
              {doc.parts.map((part) => (
                <option key={part.start} value={part.start}>
                  {part.title}
                </option>
              ))}
            </select>
          )}
          <Tool label={t.prev} disabled={page === 1} onClick={() => go(page - 1)}>
            <ChevronLeft />
          </Tool>
          <span>
            {page} / {doc.numPages}
          </span>
          <Tool label={t.next} disabled={page === doc.numPages} onClick={() => go(page + 1)}>
            <ChevronRight />
          </Tool>
        </div>
      )}
    </>
  )
}

export function Preview({
  file,
  rotate,
  standalone,
  typeMenu,
}: {
  file?: Entry
  rotate: () => void
  standalone: boolean
  typeMenu: ReactNode
}) {
  const [zoom, setZoom] = useState(100)
  const [full, expand] = useState(false)
  const [dim, setDim] = useState(true)
  const off = !file || kind(file) === 'other'
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (full && e.key === 'Escape' && !document.querySelector('dialog[open], .preview .popup'))
        expand(false)
    }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [full])
  useEffect(() => {
    setZoom(100)
    expand(false)
  }, [file?.id])
  return (
    <section className={'preview' + (full ? ' full' : '') + (dim ? ' dim' : '')}>
      <div className="row preview-tools">
        <div className="preview-title">
          {(standalone || full) && typeMenu ? (
            <div className="file-type" key={file?.id}>
              {typeMenu}
            </div>
          ) : (
            <h2>
              <Eye />
              {t.preview}
            </h2>
          )}
          {file && (
            <bdi className="truncate" title={newName(file)}>
              {newName(file)}
            </bdi>
          )}
        </div>
        <div className="cluster">
          <Tool label={t.zoomOut} disabled={off || zoom <= 25} onClick={() => setZoom(zoom - 25)}>
            <Minus />
          </Tool>
          <Tool label={t.resetZoom} disabled={off} onClick={() => setZoom(100)} className="zoom">
            {zoom}%
          </Tool>
          <Tool label={t.zoomIn} disabled={off || zoom >= 400} onClick={() => setZoom(zoom + 25)}>
            <Plus />
          </Tool>
          <i className="divider" />
          {file && kind(file) === 'pdf' && (
            <Tool
              className="paper-light"
              label={dim ? t.lightPaper : t.darkPaper}
              onClick={() => setDim(!dim)}
            >
              <SunDim />
            </Tool>
          )}
          <Tool label={t.rotate} disabled={off} onClick={rotate}>
            <RotateCw />
          </Tool>
          <Tool label={full ? t.collapse : t.expand} disabled={off} onClick={() => expand(!full)}>
            {full ? <Minimize2 /> : <Maximize2 />}
          </Tool>
        </div>
      </div>
      <div className="stage">
        {file ? (
          <Content file={file} zoom={zoom} key={file.id} />
        ) : (
          <div className="blank">
            <div className="blank-icon">
              <FileSearch size={34} strokeWidth={1.5} />
            </div>
            <h3>{t.noSelection}</h3>
            <p>{t.pick}</p>
          </div>
        )}
      </div>
    </section>
  )
}
