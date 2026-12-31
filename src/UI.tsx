import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type CSSProperties,
  type PointerEvent,
} from 'react'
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

interface MenuItem {
  label: string
  icon?: ReactNode
  action: () => void
  danger?: boolean
  section?: string
  checked?: boolean
  count?: number
}

export function Menu({
  label,
  children,
  items,
  secondary,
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
  items: MenuItem[]
  secondary?: MenuItem[]
}) {
  const [open, show] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const popup = useRef<HTMLDivElement>(null)
  // Folder options must stay visible even when the last row is at the edge of the scrolling tree.
  useLayoutEffect(() => {
    if (!open || align !== 'floating') return
    const anchor = ref.current!
    const menu = popup.current!
    function place() {
      const box = anchor.getBoundingClientRect()
      const height = menu.offsetHeight
      const top = box.bottom + height + 8 < innerHeight ? box.bottom + 5 : box.top - height - 5
      menu.style.top = Math.max(6, top) + 'px'
      menu.style.left = Math.max(6, box.right - menu.offsetWidth) + 'px'
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open, align])
  useEffect(() => {
    if (!open) return
    function outside(e: globalThis.PointerEvent) {
      if (!ref.current?.contains(e.target as Node)) show(false)
    }
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        show(false)
        ref.current?.querySelector('button')?.focus()
      }
    }
    window.addEventListener('pointerdown', outside)
    window.addEventListener('keydown', escape)
    return () => {
      window.removeEventListener('pointerdown', outside)
      window.removeEventListener('keydown', escape)
    }
  }, [open])
  function options(group: MenuItem[]) {
    return group.map((item, i) => (
      <Fragment key={i}>
        {item.section && <h4>{item.section}</h4>}
        <button
          className={item.danger ? 'danger' : ''}
          aria-pressed={item.checked}
          onClick={() => {
            show(false)
            ref.current?.querySelector('button')?.focus({ preventScroll: true })
            item.action()
          }}
        >
          {item.icon}
          <span>{item.label}</span>
          {item.count !== undefined && <small aria-hidden="true">{item.count}</small>}
          {(item.checked || item.label === current) && <Check size={15} />}
        </button>
      </Fragment>
    ))
  }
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
        <div ref={popup} className={'popup ' + align + (secondary ? ' two-columns' : '')}>
          {secondary ? (
            <>
              <div>{options(items)}</div>
              <div>{options(secondary)}</div>
            </>
          ) : (
            options(items)
          )}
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
  drawer = false,
}: {
  title: string
  close: () => void
  children: ReactNode
  wide?: boolean
  drawer?: boolean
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
      className={drawer ? 'drawer' : wide ? 'wide' : ''}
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

export type Panel = 'folders' | 'files' | 'preview'

export function Columns({
  left,
  center,
  right,
  initial,
  remember,
  panel,
}: {
  initial: [number, number]
  remember: (pair: [number, number]) => void
  left: ReactNode
  center: ReactNode
  right: ReactNode
  panel: Panel
}) {
  const [widths, set] = useState<[number, number]>(() => {
    const left = initial[0] || Math.min(308, Math.max(224, window.innerWidth * 0.19))
    const right = initial[1] || Math.max(330, window.innerWidth * 0.34)
    return left + right + 470 > window.innerWidth && window.innerWidth > 1080 ? [0, 0] : initial
  })
  useEffect(() => {
    const timer = setTimeout(() => remember(widths), 150)
    return () => clearTimeout(timer)
  }, [widths, remember])
  const root = useRef<HTMLElement>(null)
  const clamp = (side: number, width: number) => {
    const nodes = root.current!.children
    const available = root.current!.clientWidth - nodes[side ? 0 : 4].clientWidth - 470
    return Math.min(available, Math.max(side ? 330 : 224, width))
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
      className="workspace"
      data-panel={panel}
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
