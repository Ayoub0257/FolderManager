import { useState } from 'react'
import { ArrowDownAZ, FilePlus2, RotateCw } from 'lucide-react'
import { combine, type Sheet } from './merge'
import { MergeAccess } from './MergeAccess'
import { kind, newName, type Entry } from './model'
import { validName } from './organize'
import { Reorder } from './Reorder'
import { Thumbnail } from './Preview'
import { Dialog, Tool } from './UI'
import { t } from './text'

export function MergeDialog({
  files,
  close,
  save,
  pick = false,
}: {
  files: Entry[]
  close: () => void
  save: (file: Entry, keep: boolean, sources: Entry[]) => void
  pick?: boolean
}) {
  const [choices, check] = useState(() => new Set(files.length <= 4 ? files.map((f) => f.id) : []))
  const [sources, start] = useState<Entry[]>(pick ? [] : files)
  const [pages, set] = useState<Sheet[]>([])
  const [byFile, mode] = useState(files.every((f) => kind(f) === 'pdf'))
  const [name, rename] = useState(t.mergedName)
  const [keep, retain] = useState(true)
  const [busy, working] = useState(false)
  const [error, fail] = useState('')
  const stem = name.replace(/\.pdf$/i, '')
  const valid = validName(stem) && stem.length <= 251
  async function merge() {
    if (!valid || busy || !pages.length) return
    working(true)
    fail('')
    try {
      const output = await combine(sources, pages, stem)
      save(output, keep, sources)
    } catch (err) {
      fail(err instanceof Error ? err.message : t.mergeError)
      working(false)
    }
  }
  if (!sources.length)
    return (
      <Dialog title={t.mergePdfs} close={close}>
        <p>{t.mergeIntro}</p>
        {!!files.length && (
          <div className="pdf-picks">
            <label className="keep">
              <input
                type="checkbox"
                checked={choices.size === files.length}
                onChange={(e) => check(new Set(e.target.checked ? files.map((f) => f.id) : []))}
              />
              {t.selectAll}
            </label>
            {files.map((file) => (
              <label className="keep" key={file.id} title={file.path}>
                <input
                  type="checkbox"
                  checked={choices.has(file.id)}
                  onChange={(e) => {
                    const next = new Set(choices)
                    if (e.target.checked) next.add(file.id)
                    else next.delete(file.id)
                    check(next)
                  }}
                />
                <bdi className="truncate">{newName(file)}</bdi>
              </label>
            ))}
          </div>
        )}
        <div className="end">
          <button className="btn" onClick={close}>
            {t.cancel}
          </button>
          <button
            className="btn primary"
            disabled={choices.size < 2}
            onClick={() => start(files.filter((f) => choices.has(f.id)))}
          >
            {t.nextMerge}
          </button>
        </div>
      </Dialog>
    )
  if (!pages.length) return <MergeAccess files={sources} close={close} ready={set} />
  const groups = new Map<string, Sheet[]>()
  for (const page of pages) {
    const list = groups.get(page.file.id) || []
    list.push(page)
    groups.set(page.file.id, list)
  }
  const rows = byFile ? [...groups.values()].map((group) => group[0]) : pages
  function reorder(order: Sheet[]) {
    set(byFile ? order.flatMap((page) => groups.get(page.file.id)!) : order)
  }
  function rotate(id: string) {
    set(
      pages.map((p) =>
        p.id === id ? { ...p, file: { ...p.file, rotation: (p.file.rotation + 90) % 360 } } : p,
      ),
    )
  }
  return (
    <Dialog title={t.mergeTitle} close={() => !busy && close()} wide>
      <label>
        {t.pdfName}
        <input
          dir="auto"
          value={name}
          disabled={busy}
          data-focus
          onFocus={(e) => e.target.select()}
          onChange={(e) => rename(e.target.value)}
        />
        {!valid && <small className="danger">{t.invalid}</small>}
      </label>
      <div className="row merge-controls" inert={busy}>
        <div className="switcher">
          <button
            className={byFile ? 'on' : ''}
            onClick={() => {
              set([...groups.values()].flat())
              mode(true)
            }}
          >
            {t.byFiles}
          </button>
          <button className={!byFile ? 'on' : ''} onClick={() => mode(false)}>
            {t.byPages}
          </button>
        </div>
        <strong>{t.pages(pages.length)}</strong>
        <button
          className="btn small"
          onClick={() =>
            reorder(
              [...rows].sort(
                (a, b) =>
                  newName(a.file).localeCompare(newName(b.file), undefined, {
                    numeric: true,
                    sensitivity: 'base',
                  }) || a.page - b.page,
              ),
            )
          }
        >
          <ArrowDownAZ />
          {t.sortPDF}
        </button>
      </div>
      <p>{byFile ? t.mergeOrder : t.mergePages}</p>
      {error && (
        <p role="alert" className="danger">
          {error}
        </p>
      )}
      <div className="sheets" inert={busy}>
        <Reorder
          items={rows}
          set={reorder}
          render={({ file, page, id }) => (
            <>
              <Thumbnail file={file} page={page} />
              <div className="sheet-name">
                <bdi className="truncate" title={newName(file)}>
                  {newName(file)}
                </bdi>
              </div>
              {kind(file) === 'pdf' ? (
                <span>{byFile ? t.pages(groups.get(file.id)!.length) : t.page + ' ' + page}</span>
              ) : (
                <div className="cluster">
                  <Tool label={t.rotateImage + newName(file)} onClick={() => rotate(id)}>
                    <RotateCw size={16} />
                  </Tool>
                  {file.rotation}°
                </div>
              )}
            </>
          )}
        />
      </div>
      <label className="keep">
        <input type="checkbox" disabled={busy} checked={keep} onChange={(e) => retain(e.target.checked)} />
        {t.keep}
      </label>
      <p>{t.mergeHelp}</p>
      <div className="end">
        <button className="btn" onClick={close} disabled={busy}>
          {t.cancel}
        </button>
        <button className="btn primary" disabled={busy || !valid} onClick={merge}>
          <FilePlus2 />
          {busy ? t.merging : t.createPDF}
        </button>
      </div>
    </Dialog>
  )
}
