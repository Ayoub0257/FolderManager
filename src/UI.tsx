import { useEffect, useRef, useState, type ReactNode, type CSSProperties, type PointerEvent } from 'react'
import { X, Check } from 'lucide-react'
import { t } from './text'

export function Tool({
  label,
  onClick,
  disabled,
  children,
  className = '',
}: {
  label: string
  onClick: () => void
  disabled?: boolean
  children: ReactNode
  className?: string
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      className={'tool ' + className}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  )
}

export function Menu({
  label,
  children,
  items,
  className = 'btn',
  current,
  align = '',
  disabled,
}: {
  label: string
  children: ReactNode
  className?: string
  current?: string
  align?: string
  disabled?: boolean
  items: { label: string; icon?: ReactNode; action: () => void; danger?: boolean }[]
}) {
  const [open, show] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    function outside(e: globalThis.PointerEvent) {
      if (!ref.current?.contains(e.target as Node)) show(false)
    }
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape') show(false)
    }
    window.addEventListener('pointerdown', outside)
    window.addEventListener('keydown', escape)
    return () => {
      window.removeEventListener('pointerdown', outside)
      window.removeEventListener('keydown', escape)
    }
  }, [open])
  return (
    <div
      className="menu"
      ref={ref}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) show(false)
      }}
    >
      <button
        className={className}
        disabled={disabled}
        aria-expanded={open}
        aria-label={label}
        title={label}
        onClick={() => show(!open)}
      >
        {children}
      </button>
      {open && (
        <div className={'popup ' + align}>
          {items.map((item) => (
            <button
              key={item.label}
              className={item.danger ? 'danger' : ''}
              onClick={() => {
                show(false)
                item.action()
              }}
            >
              {item.icon}
              <span>{item.label}</span>
              {item.label === current && <Check size={15} />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function Dialog({
  title,
  close,
  children,
  wide = false,
}: {
  title: string
  close: () => void
  children: ReactNode
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    el.querySelector<HTMLElement>('[data-focus]')?.focus()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={wide ? 'wide' : ''}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="dialog-body">
        <div className="row">
          <h2>{title}</h2>
          <Tool label={t.close} onClick={close}>
            <X />
          </Tool>
        </div>
        {children}
      </div>
    </dialog>
  )
}

export function Columns({
  left,
  center,
  right,
  initial,
  remember,
}: {
  initial: [number, number]
  remember: (pair: [number, number]) => void
  left: ReactNode
  center: ReactNode
  right: ReactNode
}) {
  const [widths, set] = useState<[number, number]>(() => {
    const left = initial[0] || Math.min(307, Math.max(234, window.innerWidth * 0.186))
    const right = initial[1] || window.innerWidth * 0.36
    return left + right + 490 > Math.max(1280, window.innerWidth) ? [0, 0] : initial
  })
  useEffect(() => {
    const timer = setTimeout(() => remember(widths), 150)
    return () => clearTimeout(timer)
  }, [widths, remember])
  const root = useRef<HTMLElement>(null)
  const clamp = (side: number, width: number) => {
    const nodes = root.current!.children
    const available = root.current!.clientWidth - nodes[side ? 0 : 4].clientWidth - 490
    return Math.min(available, Math.max(side ? 330 : 200, width))
  }
  const resize = (side: number, w: number) =>
    set((old) => (side ? [old[0], clamp(side, w)] : [clamp(side, w), old[1]]))
  function drag(side: number, e: PointerEvent<HTMLDivElement>) {
    const node = e.currentTarget
    node.setPointerCapture(e.pointerId)
    const rect = root.current!.getBoundingClientRect()
    node.onpointermove = (event) =>
      resize(side, side ? rect.right - event.clientX : event.clientX - rect.left)
    node.onlostpointercapture = () => {
      node.onpointermove = null
    }
  }
  useEffect(() => {
    const reset = () => set([0, 0])
    window.addEventListener('resize', reset)
    return () => window.removeEventListener('resize', reset)
  }, [])
  const handle = (side: number) => (
    <div
      className="handle"
      role="separator"
      tabIndex={0}
      aria-label={t.resize}
      aria-orientation="vertical"
      onPointerDown={(e) => drag(side, e)}
      onDoubleClick={() => set([0, 0])}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight')
          resize(
            side,
            root.current!.children[side ? 4 : 0].clientWidth +
              ((e.key === 'ArrowLeft') !== !!side ? -20 : 20),
          )
      }}
    />
  )
  return (
    <main
      ref={root}
      style={
        {
          '--left': widths[0] ? widths[0] + 'px' : undefined,
          '--right': widths[1] ? widths[1] + 'px' : undefined,
        } as CSSProperties
      }
    >
      {left}
      {handle(0)}
      {center}
      {handle(1)}
      {right}
    </main>
  )
}
