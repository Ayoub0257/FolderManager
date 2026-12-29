import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { FolderOpen, Folder, Inbox, Eye, ArrowUpDown, ListFilter, Plus, Search, X } from 'lucide-react'
import { key, kind, newName, type Entry, type Workspace } from './model'
import { CategoryIcon, dragType } from './Tree'
import { categoryLabel, isExercise, typeLabel } from './organize'
import { locationOf, loose, type Hierarchy } from './folders'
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
  categories,
  counts,
  category,
  missing,
  setCategory,
  addCategory,
}: {
  query: string
  setQuery: (s: string) => void
  filter: Filter
  setFilter: (v: Filter) => void
  sort: Sort
  setSort: (v: Sort) => void
  categories: string[]
  counts: Map<string, number>
  category?: string
  missing?: 'td' | 'exam'
  setCategory: (v?: string, missing?: 'td' | 'exam') => void
  addCategory: () => void
}) {
  const activeCategory = missing || category
  const activeLabel = missing ? t.missingSolutions[missing] : categoryLabel(category || '')
  const filtered = filter !== 'all' || !!activeCategory
  return (
    <>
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
            <Tool label={t.clearSearch} onClick={() => setQuery('')}>
              <X />
            </Tool>
          ) : (
            <kbd>/</kbd>
          )}
        </div>
        <Menu
          label={t.filter}
          className={'btn small' + (filtered ? ' chosen' : '')}
          items={[
            {
              section: t.category,
              label: t.allCategories,
              checked: !category && !missing,
              action: () => setCategory(),
            },
            ...categories.map((v) => ({
              label: categoryLabel(v),
              icon: <CategoryIcon type={v} />,
              checked: category === v,
              count: counts.get(v) || 0,
              action: () => setCategory(category === v ? undefined : v),
            })),
            { label: t.addType, icon: <Plus size={16} />, action: addCategory },
          ]}
          secondary={[
            ...(Object.keys(t.filters) as Filter[]).map((v) => ({
              section: v === 'all' ? t.format : undefined,
              label: t.filters[v],
              checked: filter === v,
              action: () => setFilter(filter === v ? 'all' : v),
            })),
            ...(['td', 'exam'] as const).map((v) => ({
              section: v === 'td' ? t.solutionStatus : undefined,
              label: t.missingSolutions[v],
              checked: missing === v,
              action: () => setCategory(undefined, missing === v ? undefined : v),
            })),
          ]}
        >
          <ListFilter />
          {t.filter}
        </Menu>
        <Menu
          label={t.sort}
          className={'btn small' + (sort === 'added' ? '' : ' chosen')}
          current={t.sorts[sort]}
          items={(Object.keys(t.sorts) as Sort[]).map((v) => ({
            label: t.sorts[v],
            action: () => setSort(v),
          }))}
        >
          <ArrowUpDown />
          {t.sort}
        </Menu>
      </div>
      {filtered && (
        <div className="active-filters">
          {activeCategory && (
            <button onClick={() => setCategory()} aria-label={t.removeFilter + activeLabel}>
              <CategoryIcon type={activeCategory} />
              <bdi className="truncate">{activeLabel}</bdi>
              <X size={14} />
            </button>
          )}
          {filter !== 'all' && (
            <button onClick={() => setFilter('all')} aria-label={t.removeFilter + t.filters[filter]}>
              {t.filters[filter]}
              <X size={14} />
            </button>
          )}
        </div>
      )}
    </>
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
  openFolder,
  showPreview,
}: {
  emptyState: 'filter' | 'folder' | 'copies' | 'category'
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
  openFolder: (id: string) => void
  showPreview: (id: string) => void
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
  const filtered = emptyState === 'filter' || emptyState === 'category'
  if (!files.length)
    return (
      <div className="blank">
        {filtered ? <Search size={28} /> : <FolderOpen size={32} />}
        <h3>{filtered ? t.noResults : emptyState === 'folder' ? t.emptyGroup : t.noCopies}</h3>
        <p>
          {
            {
              filter: t.noResultsHint,
              category: t.noCategoryHint,
              folder: t.dragHere,
              copies: t.noCopiesHint,
            }[emptyState]
          }
        </p>
        <button className="link" onClick={reset}>
          {filtered ? t.clearFilters : t.backAll}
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
        <span>{t.fileName}</span>
        <span>{t.zipFolder}</span>
      </div>
      <div ref={list} className="files" onScroll={(e) => scroll(e.currentTarget.scrollTop)}>
        <div style={{ height: files.length * ITEM, position: 'relative' }}>
          {visible.map((f, index) => {
            const name = newName(f)
            const folder = locationOf(f)
            const path = tree.path(folder)
            const FolderIcon = folder === loose ? Inbox : Folder
            return (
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
                  {editing === f.id ? (
                    <Editor file={f} finish={finish} />
                  ) : (
                    <div className="clip">
                      <bdi className={'truncate' + (name === f.name ? '' : ' changed')} title={f.path}>
                        {name}
                      </bdi>
                      <small title={duplicates.has(f.id) ? t.sameAs + duplicates.get(f.id)!.path : f.path}>
                        {duplicates.has(f.id) && <em>{f.hidden ? t.hidden : t.duplicate} · </em>}
                        {sizeLabel(f.blob.size)}
                        {kind(f) === 'other' && ' · ' + t.noPreview}
                      </small>
                      {name !== f.name && (
                        <small title={f.path}>
                          {t.originalName} · <bdi>{f.name}</bdi>
                        </small>
                      )}
                    </div>
                  )}
                </div>
                <div className="clip file-location">
                  <button
                    className={'folder-link' + (folder === loose ? ' loose' : '')}
                    title={t.openFolder + path}
                    onClick={(e) => {
                      e.stopPropagation()
                      openFolder(folder)
                    }}
                    onDoubleClick={(e) => e.stopPropagation()}
                  >
                    <FolderIcon size={15} />
                    <bdi className="truncate">{path.split('/').join(' / ')}</bdi>
                  </button>
                  {!f.course &&
                    f.type !== 'other' &&
                    key(tree.nodes.get(folder)?.name || '') !== key(f.type) && (
                      <small>{typeLabel(f.type)}</small>
                    )}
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
                <button
                  className="tool open-preview"
                  aria-label={t.previewFile + name}
                  onClick={(e) => {
                    e.stopPropagation()
                    showPreview(f.id)
                  }}
                >
                  <Eye size={17} />
                </button>
              </div>
            )
          })}
        </div>
      </div>
    </>
  )
}
