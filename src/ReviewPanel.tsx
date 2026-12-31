import { useEffect, useState, type DragEvent } from 'react'
import { Clock3, FolderInput, Pin, PinOff, Undo2 } from 'lucide-react'
import { dragFiles, draggedIds, dragType, trayDrag } from './drag'
import { locationOf, type Hierarchy } from './folders'
import { rankedMatches, type MatchFile } from './matches'
import { newName, type Entry } from './model'
import { typeClass, typeLabel } from './organize'
import { Thumbnail } from './Preview'
import { t } from './text'
import { Dialog, Tool } from './UI'

function MatchLabel({ item }: { item: MatchFile }) {
  return (
    <>
      <Thumbnail file={item.file} />
      <span className="review-label">
        <small>
          <strong className={typeClass(item.type)}>{typeLabel(item.type)}</strong>
          <bdi className="truncate">{item.course || t.noCourse}</bdi>
        </small>
        <bdi className="truncate">{newName(item.file)}</bdi>
      </span>
    </>
  )
}

export function MatchDialog({
  source,
  pins,
  choose,
  close,
}: {
  source: MatchFile
  pins: MatchFile[]
  choose: (pin: MatchFile) => void
  close: () => void
}) {
  return (
    <Dialog title={source.type === 'solution' ? t.solves : t.solvedBy} close={close}>
      <div className="match-source">
        <MatchLabel item={source} />
      </div>
      <p>{t.chooseMatch}</p>
      <div className="match-options">
        {rankedMatches(source, pins).map(({ pin, likely }) => (
          <button key={pin.file.id} onClick={() => choose(pin)} title={newName(pin.file)}>
            <MatchLabel item={pin} />
            {likely && <span className="likely">{t.likely}</span>}
          </button>
        ))}
      </div>
    </Dialog>
  )
}

interface PanelProps {
  tree: Hierarchy
  labels: Map<string, string>
  pins: MatchFile[]
  deferred: Entry[]
  pin: (id: string) => void
  pair: (source: string, pin: MatchFile) => void
  defer: (ids: string[]) => void
  restore: (id: string) => void
  move: (ids: string[]) => void
  preview: (file: Entry) => void
}

const compact = window.matchMedia('(max-width: 1080px)')
export function ReviewPanel({
  tree,
  labels,
  pins,
  deferred,
  pin,
  pair,
  defer,
  restore,
  move,
  preview,
}: PanelProps) {
  const [mobile, setMobile] = useState(compact.matches)
  const [drawer, show] = useState<'pins' | 'later'>()
  const [target, hover] = useState('')
  useEffect(() => {
    function resize() {
      setMobile(compact.matches)
      show(undefined)
    }
    compact.addEventListener('change', resize)
    return () => compact.removeEventListener('change', resize)
  }, [])

  function drop(id: string, accept: (ids: string[]) => void) {
    return {
      'data-active': target === id,
      onDragOver(e: DragEvent) {
        if (!e.dataTransfer.types.includes(dragType) || e.dataTransfer.types.includes(trayDrag)) return
        e.preventDefault()
        e.dataTransfer.dropEffect = 'move'
        hover(id)
      },
      onDragLeave(e: DragEvent) {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) hover('')
      },
      onDrop(e: DragEvent) {
        hover('')
        const ids = draggedIds(e)
        if (!ids.length || e.dataTransfer.types.includes(trayDrag)) return
        e.preventDefault()
        e.stopPropagation()
        accept(ids)
      },
    }
  }
  function inspect(file: Entry) {
    show(undefined)
    preview(file)
  }
  const waiting = pins.length ? (
    <>
      {!mobile && <p>{t.dropMatch}</p>}
      <div className="review-list">
        {pins.map((item) => (
          <div
            key={item.file.id}
            className="review-item pin-item"
            {...drop(item.file.id, ([source]) => pair(source, item))}
          >
            <button className="inspect" onClick={() => inspect(item.file)} title={newName(item.file)}>
              <MatchLabel item={item} />
            </button>
            <Tool label={t.unpin + ' ' + newName(item.file)} onClick={() => pin(item.file.id)}>
              <PinOff size={16} />
            </Tool>
          </div>
        ))}
      </div>
    </>
  ) : (
    <p>{t.pinHint}</p>
  )
  const tray = deferred.length ? (
    <div className="review-list">
      {deferred.map((file) => {
        const path = tree.displayPath(locationOf(file))
        const type = labels.get(file.id)!
        return (
          <div
            key={file.id}
            className="review-item tray-item"
            draggable
            onDragStart={(e) => dragFiles(e, file)}
          >
            <button className="inspect" onClick={() => inspect(file)} title={newName(file)}>
              <Thumbnail file={file} />
              <span className="review-label">
                <bdi className="truncate">{newName(file)}</bdi>
                <small className="truncate" title={typeLabel(type) + ' · ' + path}>
                  <i className={'type-dot ' + typeClass(type)} aria-label={typeLabel(type)} />
                  {path}
                </small>
              </span>
            </button>
            <Tool
              label={t.move + ' ' + newName(file)}
              onClick={() => {
                show(undefined)
                move([file.id])
              }}
            >
              <FolderInput size={16} />
            </Tool>
            <button className="link return-file" title={t.returnTo + path} onClick={() => restore(file.id)}>
              <Undo2 size={14} />
              {t.putBack}
            </button>
          </div>
        )
      })}
    </div>
  ) : (
    <p>{t.laterHint}</p>
  )
  const pinCount = <span className="badge">{pins.length}</span>
  const laterCount = <span className="badge">{deferred.length}</span>
  if (mobile)
    return (
      <div className="review-bar">
        <button onClick={() => show('pins')} aria-expanded={drawer === 'pins'}>
          <Pin size={16} />
          {t.pinCount}
          {pinCount}
        </button>
        <button onClick={() => show('later')} aria-expanded={drawer === 'later'} {...drop('later', defer)}>
          <Clock3 size={16} />
          {t.later}
          {laterCount}
        </button>
        {drawer && (
          <Dialog drawer title={drawer === 'pins' ? t.waiting : t.later} close={() => show(undefined)}>
            {drawer === 'pins' ? waiting : tray}
          </Dialog>
        )}
      </div>
    )
  return (
    <div className="review-panel">
      <section aria-label={t.waiting}>
        <h3>
          <Pin size={16} />
          {t.waiting}
          {pinCount}
        </h3>
        {waiting}
      </section>
      <section aria-label={t.later} {...drop('later', defer)}>
        <h3>
          <Clock3 size={16} />
          {t.later}
          {laterCount}
        </h3>
        {tray}
      </section>
    </div>
  )
}
