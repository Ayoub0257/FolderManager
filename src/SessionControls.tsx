import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { CircleCheck, LoaderCircle, TriangleAlert, Trash2, LogOut } from 'lucide-react'
import { t } from './text'
import type { History } from './history'
import type { Session, View } from './session'
import { Dialog } from './UI'

export function SessionControls({
  store,
  history,
  view,
  reset,
  empty,
}: {
  store?: Session
  history: History
  view: View
  reset: () => void
  empty: boolean
}) {
  const [status, show] = useState<'saved' | 'saving' | 'noStorage' | 'conflictTab' | 'storageError'>(
    store ? 'saved' : 'noStorage',
  )
  const [confirm, ask] = useState(false)
  const [busy, wait] = useState(false)
  const first = useRef(true)
  useLayoutEffect(() => {
    if (!store || first.current) {
      first.current = false
      return
    }
    let current = true
    show('saving')
    store
      .write({ history, view })
      .then(() => {
        if (current) show('saved')
      })
      .catch(() => {
        if (current) show(store.conflict ? 'conflictTab' : 'storageError')
      })
    return () => {
      current = false
    }
  }, [store, history, view])
  async function clear() {
    wait(true)
    try {
      await store?.write(null)
      reset()
    } catch {
      show(store?.conflict ? 'conflictTab' : 'storageError')
      ask(false)
      wait(false)
    }
  }
  const ok = status === 'saved'
  const saving = status === 'saving'
  useEffect(() => {
    if (ok || (!history.past.length && !history.future.length)) return
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [ok, history])
  if (empty && (ok || saving)) return null
  const sample = history.present.sample
  const action = sample ? t.exitSample : t.clear
  return (
    <>
      <span role="status" className={'status ' + (ok || saving ? '' : 'danger')}>
        {ok ? <CircleCheck /> : saving ? <LoaderCircle /> : <TriangleAlert />}
        {t[status]}
      </span>
      <i className="divider" />
      <button className="tool shortcut" onClick={() => ask(true)}>
        {sample ? <LogOut /> : <Trash2 />}
        {action}
      </button>
      {confirm && (
        <Dialog title={sample ? t.exitTitle : t.clearTitle} close={() => !busy && ask(false)}>
          <p>{sample ? t.exitHint : store ? t.clearHint : t.memoryHint}</p>
          <div className="end">
            <button className="btn" disabled={busy} onClick={() => ask(false)}>
              {t.cancel}
            </button>
            <button className="btn destructive" disabled={busy} onClick={clear}>
              {action}
            </button>
          </div>
        </Dialog>
      )}
    </>
  )
}
