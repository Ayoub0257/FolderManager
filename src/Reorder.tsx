import { useState, type ReactNode } from 'react'
import { ChevronDown, ChevronUp, GripVertical } from 'lucide-react'
import { t } from './text'
import { Tool } from './UI'

export function Reorder<T extends { id: string }>({
  items,
  set,
  render,
}: {
  items: T[]
  set: (next: T[]) => void
  render: (item: T, index: number) => ReactNode
}) {
  const [target, setTarget] = useState<number>()
  function move(from: number, to: number) {
    setTarget(undefined)
    if (from === to || !items[from] || !items[to]) return
    const list = items.slice()
    list.splice(to, 0, ...list.splice(from, 1))
    set(list)
  }
  return (
    <div className="reorder">
      {items.map((item, i) => (
        <div
          className={'order-row' + (i === target ? ' destination' : '')}
          key={item.id}
          draggable
          onDragStart={(e) => {
            e.dataTransfer.setData('application/x-position', String(i))
            e.dataTransfer.effectAllowed = 'move'
          }}
          onDragOver={(e) => {
            if (e.dataTransfer.types.includes('application/x-position')) {
              e.preventDefault()
              setTarget(i)
            }
          }}
          onDragEnd={() => setTarget(undefined)}
          onDrop={(e) => {
            if (!e.dataTransfer.types.includes('application/x-position')) return
            e.preventDefault()
            move(Number(e.dataTransfer.getData('application/x-position')), i)
          }}
        >
          <GripVertical size={17} />
          <span>{i + 1}</span>
          {render(item, i)}
          <div className="cluster">
            <Tool label={t.up} disabled={!i} onClick={() => move(i, i - 1)}>
              <ChevronUp size={16} />
            </Tool>
            <Tool label={t.down} disabled={i === items.length - 1} onClick={() => move(i, i + 1)}>
              <ChevronDown size={16} />
            </Tool>
          </div>
        </div>
      ))}
    </div>
  )
}
