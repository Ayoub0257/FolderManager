import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { FolderOpen, ArrowRight, ArrowUpDown, ListFilter, Search, X } from 'lucide-react'
import { kind, newName, type Entry, type Workspace } from './model'
import { dragType } from './Tree'
import { isExercise, typeLabel } from './organize'
import { locationOf, type Hierarchy } from './folders'
import { t, sizeLabel } from './text'
import { Editor } from './Rename'
import { Thumbnail } from './Preview'
import { Menu, Tool } from './UI'

export type Filter = keyof typeof t.filters
export type Sort = keyof typeof t.sorts

export function Toolbar({
  query,
  setQuery,
  filter,
  setFilter,
  sort,
  setSort,
}: {
  query: string
  setQuery: (s: string) => void
  filter: Filter
  setFilter: (v: Filter) => void
  sort: Sort
  setSort: (v: Sort) => void
}) {
  return (
    <div className="toolbar">
      <div className="search">
        <Search size={17} />
        <input
          id="search"
          value={query}
          placeholder={t.search + '…'}
          aria-label={t.search}
          onChange={(e) => setQuery(e.target.value)}
        />
        {query ? (
          <Tool label={t.reset} onClick={() => setQuery('')}>
            <X />
          </Tool>
        ) : (
          <kbd>/</kbd>
        )}
      </div>
      <Menu
        label={t.filter}
        className={'btn small' + (filter === 'all' ? '' : ' chosen')}
        current={t.filters[filter]}
        items={(Object.keys(t.filters) as Filter[]).map((v) => ({
          label: t.filters[v],
          action: () => setFilter(v),
        }))}
      >
        <ListFilter />
        {t.filter}
      </Menu>
      <Menu
        label={t.sort}
        className={'btn small' + (sort === 'added' ? '' : ' chosen')}
        current={t.sorts[sort]}
        items={(Object.keys(t.sorts) as Sort[]).map((v) => ({ label: t.sorts[v], action: () => setSort(v) }))}
      >
        <ArrowUpDown />
        {t.sort}
      </Menu>
    </div>
  )
}

const ITEM = 76
export function FileList({
  emptyState,
  duplicates,
  linked,
  editing,
  beginEdit,
  finish,
  work,
  files,
  selection,
  select,
  all,
  reset,
  focus,
  tree,
  link,
}: {
  emptyState: 'filter' | 'folder' | 'copies'
  duplicates: Map<string, Entry>
  linked: Set<string>
  editing: string
  beginEdit: (id: string) => void
  finish: (value?: string, advance?: boolean) => void
  work: Workspace
  files: Entry[]
  selection: string[]
  select: (id: string, ctrl: boolean, shift: boolean, box?: boolean) => void
  all: () => void
  reset: () => void
  focus: string
  tree: Hierarchy
  link: (file: Entry) => void
}) {
  const list = useRef<HTMLDivElement>(null)
  const [offset, scroll] = useState(0)
  const [height, resize] = useState(600)
  useEffect(() => {
    if (!list.current) {
      scroll(0)
      return
    }
    const observer = new ResizeObserver(([item]) => {
      resize(item.contentRect.height)
      scroll(item.target.scrollTop)
    })
    observer.observe(list.current)
    return () => observer.disconnect()
  }, [!!files.length])
  useEffect(() => {
    if (!editing || !list.current) return
    const index = files.findIndex((f) => f.id === editing)
    if (index < 0) return
    const top = index * ITEM
    if (top < list.current.scrollTop || top + ITEM > list.current.scrollTop + height)
      list.current.scrollTop = top
  }, [editing, files, height])
  const start = Math.max(0, Math.min(files.length - Math.ceil(height / ITEM), Math.floor(offset / ITEM)) - 3)
  const visible = files.slice(start, start + Math.ceil(height / ITEM) + 7)
  const selected = new Set(selection)
  const checked = files.filter((f) => selected.has(f.id)).length
  if (!files.length)
    return (
      <div className="blank">
        {emptyState === 'filter' ? <Search size={28} /> : <FolderOpen size={32} />}
        <h3>{emptyState === 'filter' ? t.noResults : emptyState === 'folder' ? t.emptyGroup : t.noCopies}</h3>
        <p>
          {emptyState === 'filter' ? t.noResultsHint : emptyState === 'folder' ? t.dragHere : t.noCopiesHint}
        </p>
        <button className="link" onClick={reset}>
          {t.reset}
        </button>
      </div>
    )
  function click(e: MouseEvent, file: Entry) {
    select(file.id, e.ctrlKey || e.metaKey, e.shiftKey, e.target instanceof HTMLInputElement)
  }
  return (
    <>
      <div className="file-grid table-head">
        <input
          type="checkbox"
          aria-label={t.selectAll}
          checked={checked === files.length}
          ref={(el) => {
            if (el) el.indeterminate = !!checked && checked !== files.length
          }}
          onChange={all}
        />
        <span>{t.current}</span>
        <span />
        <span>{t.newName}</span>
      </div>
      <div ref={list} className="files" onScroll={(e) => scroll(e.currentTarget.scrollTop)}>
        <div style={{ height: files.length * ITEM, position: 'relative' }}>
          {visible.map((f, index) => (
            <div
              key={f.id}
              className={
                'file-grid file-row' +
                (selected.has(f.id) ? ' selected' : '') +
                (focus === f.id ? ' focused' : '')
              }
              onDoubleClick={(e) => {
                if (!(e.target instanceof HTMLInputElement)) beginEdit(f.id)
              }}
              draggable={editing !== f.id}
              onDragStart={(e) => {
                const drag = selected.has(f.id) ? selection : [f.id]
                e.dataTransfer.effectAllowed = 'move'
                e.dataTransfer.setData(dragType, JSON.stringify(drag))
              }}
              style={{ top: (start + index) * ITEM, height: ITEM }}
              onClick={(e) => click(e, f)}
            >
              <input type="checkbox" readOnly aria-label={t.select + f.name} checked={selected.has(f.id)} />
              <div className="file-info">
                <Thumbnail file={f} />
                <div className="clip">
                  <bdi className="truncate" title={f.path}>
                    {f.name}
                  </bdi>
                  <small title={duplicates.has(f.id) ? t.sameAs + duplicates.get(f.id)!.path : f.path}>
                    {duplicates.has(f.id) && <em>{f.hidden ? t.hidden : t.duplicate} · </em>}
                    {sizeLabel(f.blob.size)}
                    {kind(f) === 'other' && ' · ' + t.noPreview}
                  </small>
                </div>
              </div>
              <ArrowRight size={15} />
              {editing === f.id ? (
                <Editor file={f} finish={finish} />
              ) : (
                <div className="clip">
                  <bdi
                    className={'truncate' + (newName(f) === f.name ? ' muted' : ' changed')}
                    title={newName(f)}
                  >
                    {newName(f)}
                  </bdi>
                  <small title={tree.path(locationOf(f))}>
                    {tree.path(locationOf(f)).split('/').join(' / ')}
                    {!f.course && f.type !== 'other' && !f.folder && ' · ' + typeLabel(f.type)}
                  </small>
                  {(isExercise(f) || f.linkedTo) && (
                    <button
                      className={'pair-note ' + (isExercise(f) && !linked.has(f.id) ? 'unpaired' : '')}
                      onClick={(e) => {
                        e.stopPropagation()
                        link(f)
                      }}
                    >
                      {isExercise(f) && !linked.has(f.id)
                        ? t.missing + ' · ' + t.link
                        : t.pairedWith +
                          newName(work.files.find((v) => v.id === f.linkedTo || v.linkedTo === f.id) || f)}
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </>
  )
}
