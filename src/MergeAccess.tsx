import { useEffect, useRef, useState } from 'react'
import { FileInput, LockKeyhole, FileWarning } from 'lucide-react'
import { inspectFile, preparePdf, makeSheets, type MergeInput, type Sheet } from './merge'
import { entry, kind, newName, type Entry } from './model'
import { Dialog } from './UI'
import { t } from './text'

function ReplacePdf({ busy, choose }: { busy: boolean; choose: (file: File) => void }) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <button type="button" className="btn" disabled={busy} onClick={() => input.current?.click()}>
        <FileInput />
        {t.replaceInput}
      </button>
      <input
        ref={input}
        type="file"
        hidden
        accept=".pdf,application/pdf"
        disabled={busy}
        onChange={(e) => {
          const file = e.currentTarget.files?.[0]
          if (file) choose(file)
          e.currentTarget.value = ''
        }}
      />
    </>
  )
}

// Keep the original selection separate from the temporary inputs. A password or
// another copy can resolve one file without having to restart the whole merge.
export function MergeAccess({
  files,
  close,
  ready,
}: {
  files: Entry[]
  close: () => void
  ready: (sheets: Sheet[]) => void
}) {
  const [inputs, setInputs] = useState<MergeInput[]>([])
  const [busy, setBusy] = useState('')
  const [failure, setFailure] = useState('')
  const [error, setError] = useState('')
  const ctrl = useRef<AbortController | null>(null)
  const blocked = inputs.filter((input) => input.issue)

  useEffect(() => {
    const controller = new AbortController()
    ctrl.current = controller
    const { signal } = controller
    async function check() {
      const inspected: MergeInput[] = []
      for (const file of files) inspected.push(...(await inspectFile(file, signal)))
      if (signal.aborted) return
      if (inspected.some((input) => input.issue)) setInputs(inspected)
      else ready(makeSheets(inspected))
    }
    check().catch((err) => {
      if (!signal.aborted) setError(err instanceof Error ? err.message : t.mergeError)
    })
    return () => controller.abort()
  }, [files, ready])

  async function retry(input: MergeInput, value: string | File) {
    const signal = ctrl.current?.signal
    if (!signal || busy) return
    setBusy(input.file.id)
    setFailure('')
    setError('')
    try {
      let next: MergeInput[]
      if (typeof value === 'string') {
        const result = await preparePdf(input.file, value, signal)
        if (result.issue === 'password' || (result.issue === 'owner' && input.issue === 'owner')) {
          setFailure(input.file.id)
          return
        }
        next = [result]
      } else {
        const other = entry(value.name, value)
        if (kind(other) !== 'pdf') throw new Error(t.pdfOnly)
        next = await inspectFile(other, signal)
      }
      if (signal.aborted) return
      const updated = inputs.flatMap((item) => (item === input ? next : [item]))
      if (updated.some((item) => item.issue)) setInputs(updated)
      else ready(makeSheets(updated))
    } catch (err) {
      if (!signal.aborted) setError(err instanceof Error ? err.message : t.mergeError)
    } finally {
      if (!signal.aborted) setBusy('')
    }
  }

  return (
    <Dialog title={t.mergeTitle} close={close} wide>
      {!inputs.length && !error && (
        <div className="checking-inputs" role="status">
          <div className="loader" />
          {t.checkingPdfs}
        </div>
      )}
      {!!blocked.length && (
        <>
          <strong className="merge-count">
            {t.readyToMerge(inputs.length - blocked.length, inputs.length)}
          </strong>
          <div className="merge-issues">
            {blocked.map((input) => {
              const { file, issue } = input
              if (!issue) return null
              const locked = issue === 'owner' || issue === 'password'
              const label = issue === 'owner' ? t.ownerPassword : t.pdfPassword
              return (
                <section className="merge-issue" key={file.id}>
                  <div className="cluster">
                    {locked ? <LockKeyhole size={16} /> : <FileWarning size={16} />}
                    <strong>
                      <bdi>{newName(file)}</bdi>
                    </strong>
                  </div>
                  <p>{t.importIssues[issue]}</p>
                  <div className="access-actions">
                    {locked && (
                      <form
                        autoComplete="off"
                        onSubmit={(e) => {
                          e.preventDefault()
                          const form = e.currentTarget
                          const field = form.elements.namedItem('credential') as HTMLInputElement
                          if (!field.value) return
                          void retry(input, field.value)
                          form.reset()
                        }}
                      >
                        <input
                          type="password"
                          name="credential"
                          autoComplete="off"
                          required
                          disabled={!!busy}
                          aria-label={label + ' · ' + newName(file)}
                          placeholder={label}
                        />
                        <button className="btn primary" disabled={!!busy}>
                          {busy === file.id ? t.checkingPdfs : t.tryPassword}
                        </button>
                      </form>
                    )}
                    <ReplacePdf busy={!!busy} choose={(other) => void retry(input, other)} />
                  </div>
                  {failure === file.id && (
                    <p role="alert" className="danger">
                      {t.passwordFailed}
                    </p>
                  )}
                </section>
              )
            })}
          </div>
          <p>{t.passwordLocal}</p>
        </>
      )}
      {error && (
        <p className="danger" role="alert">
          {error}
        </p>
      )}
      <div className="end">
        <button className="btn" onClick={close}>
          {t.cancel}
        </button>
      </div>
    </Dialog>
  )
}
