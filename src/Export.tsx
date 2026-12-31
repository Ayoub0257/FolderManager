import { useMemo, useState } from 'react'
import { Download, File, TriangleAlert } from 'lucide-react'
import { fileSize, newName, type Workspace } from './model'
import { download, plan } from './exportPlan'
import { sizeLabel, t } from './text'
import { Dialog } from './UI'

export function ExportDialog({
  work,
  close,
  excluded,
}: {
  work: Workspace
  excluded: number
  close: () => void
}) {
  const entries = useMemo(() => plan(work), [work])
  const folders = new Set(entries.map((e) => e.folder))
  const deferred = entries.filter((e) => e.file.deferred)
  const changed = entries.some((e) => e.adjusted)
  const [progress, set] = useState<number>()
  const [failed, fail] = useState(false)
  const busy = progress !== undefined
  const size = fileSize(work.files)
  const tooBig =
    entries.length >= 65535 || size + entries.reduce((n, e) => n + 256 + e.path.length * 16, 0) >= 0xffffffff
  async function save() {
    set(0)
    fail(false)
    try {
      await download(entries, t.zipName, set)
      close()
    } catch {
      fail(true)
      set(undefined)
    }
  }
  return (
    <Dialog title={t.summary} close={() => !busy && close()} wide>
      <div className="stats">
        <div>
          {t.fileCount}
          <strong>{entries.length}</strong>
        </div>
        <div>
          {t.folders}
          <strong>{folders.size}</strong>
        </div>
        <div>
          {t.totalSize}
          <strong>{sizeLabel(size)}</strong>
        </div>
      </div>
      <p>
        {t.retained} {excluded ? t.excluded(excluded) : ''}
      </p>
      {!!deferred.length && (
        <p role="alert" className="warning">
          {t.laterWarning(deferred.length, deferred[0].folder)}
        </p>
      )}
      {changed && <p className="warning">{t.warning}</p>}
      <div className="paths">
        {entries.map(({ file, path, adjusted }) => (
          <div key={file.id} className={adjusted ? 'warning' : ''}>
            {adjusted ? <TriangleAlert size={16} /> : <File size={16} />}
            <div>
              {adjusted && (
                <small>
                  <bdi>{newName(file)}</bdi>
                </small>
              )}
              <bdi dir="ltr">{path}</bdi>
            </div>
          </div>
        ))}
      </div>
      {(failed || tooBig) && <p className="danger">{tooBig ? t.zipLimit : t.zipError}</p>}
      <div className="end">
        <button className="btn" disabled={busy} onClick={close}>
          {t.cancel}
        </button>
        <button className="btn primary" disabled={busy || tooBig} onClick={save}>
          <Download />
          {busy ? t.building + ' ' + progress + '%' : t.zip}
        </button>
      </div>
    </Dialog>
  )
}
