import { useEffect, useRef, useState, type MouseEvent } from 'react'
import {
  FolderOpen,
  Eye,
  ArrowUpDown,
  ListFilter,
  Plus,
  Search,
  X,
  Clock3,
  Pin,
  PinOff,
  Link2,
  ChevronDown,
  Check,
  Tags,
  WandSparkles,
} from 'lucide-react'
import { kind, newName, type Entry, type Workspace } from './model'
import { CategoryIcon } from './Tree'
import { dragFiles } from './drag'
import { matchFile, opposite, type MatchFile } from './matches'
import { categoryLabel, isExercise, typeClass, typeLabel } from './organize'
import { locationOf, type Hierarchy } from './folders'
import { t, sizeLabel } from './text'
import { Editor } from './Rename'
import { Thumbnail } from './Preview'
import { Menu, Tool } from './UI'

export type Filter = keyof typeof t.filters
export type Sort = keyof typeof t.sorts

type TypeMenuProps = {
  types: string[]
  change: (type?: string) => void
} & ({ file: Entry; type: string; count?: never } | { count: number; file?: never; type?: never })

export function TypeMenu({ types, file, type, count, change }: TypeMenuProps) {
  const label = file
    ? t.changeType +
      newName(file) +
      ' · ' +
      typeLabel(type) +
      ' · ' +
      (file.manualType ? t.chosenType : t.suggestedType)
    : t.typeForSelection(count)
  return (
    <Menu
      label={label}
      align="floating"
      className={type ? 'type-chip ' + typeClass(type) : 'btn small'}
      items={[
        ...types.map((value) => ({
          label: typeLabel(value),
          icon: <i className={'type-dot ' + typeClass(value)} />,
          checked: !!file?.manualType && type === value,
          action: () => change(value),
        })),
        {
          label: t.autoType,
          icon: <WandSparkles size={15} />,
          checked: !!file && !file.manualType,
          action: () => change(),
        },
      ]}
    >
      {type ? (
        <>
          {file?.manualType ? <Check size={13} /> : <i className="type-dot" />}
          <span className="truncate">{typeLabel(type)}</span>
          <ChevronDown size={13} />
        </>
      ) : (
        <>
          <Tags />
          {t.fileType}
        </>
      )}
    </Menu>
  )
}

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
  labels,
  labelFiles,
  link,
  pins,
  pin,
  match,
  defer,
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
  labels: Map<string, string>
  labelFiles: (ids: string[], type?: string) => void
  link: (file: Entry) => void
  pins: MatchFile[]
  pin: (id: string) => void
  match: (file: MatchFile) => void
  defer: (ids: string[]) => void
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
        <span className="type-heading">{t.fileType}</span>
      </div>
      <div ref={list} className="files" onScroll={(e) => scroll(e.currentTarget.scrollTop)}>
        <div style={{ height: files.length * ITEM, position: 'relative' }}>
          {visible.map((f, index) => {
            const name = newName(f)
            const path = tree.displayPath(locationOf(f))
            const location = t.folder + ' · ' + path
            const candidate = matchFile(work, f, linked)
            const pinned = work.pins?.includes(f.id) || false
            const pinLabel = (pinned ? t.unpin : t.pin) + ' ' + name
            return (
              <div
                key={f.id}
                title={location}
                className={
                  'file-grid file-row' +
                  (selected.has(f.id) ? ' selected' : '') +
                  (focus === f.id ? ' focused' : '')
                }
                onDoubleClick={(e) => {
                  if (!(e.target as Element).closest('button, input')) beginEdit(f.id)
                }}
                draggable={editing !== f.id}
                onDragStart={(e) => dragFiles(e, f, selection)}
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
                      <bdi
                        className={'truncate' + (name === f.name ? '' : ' changed')}
                        title={f.path === path + '/' + f.name ? f.path : f.path + '\n' + location}
                      >
                        {name}
                      </bdi>
                      {name !== f.name && (
                        <small title={f.path}>
                          {t.originalName} · <bdi>{f.name}</bdi>
                        </small>
                      )}
                      <div className="file-details">
                        <small title={duplicates.has(f.id) ? t.sameAs + duplicates.get(f.id)!.path : f.path}>
                          {duplicates.has(f.id) && <em>{f.hidden ? t.hidden : t.duplicate} · </em>}
                          {sizeLabel(f.blob.size)}
                          {kind(f) === 'other' && ' · ' + t.noPreview}
                        </small>
                        {candidate && pins.some((p) => opposite(candidate, p)) ? (
                          <button
                            className="pair-note match-link"
                            onClick={(e) => {
                              e.stopPropagation()
                              match(candidate)
                            }}
                          >
                            <Link2 size={14} />
                            {candidate.type === 'solution' ? t.solves : t.solvedBy}
                          </button>
                        ) : (
                          (isExercise(f) || f.linkedTo) && (
                            <button
                              className={
                                'pair-note ' + (isExercise(f) && !linked.has(f.id) ? 'unpaired' : '')
                              }
                              onClick={(e) => {
                                e.stopPropagation()
                                link(f)
                              }}
                            >
                              {isExercise(f) && !linked.has(f.id)
                                ? t.missing + ' · ' + t.link
                                : t.pairedWith +
                                  newName(
                                    work.files.find((v) => v.id === f.linkedTo || v.linkedTo === f.id) || f,
                                  )}
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  )}
                </div>
                <div className="file-type" onClick={(e) => e.stopPropagation()}>
                  <TypeMenu
                    file={f}
                    type={labels.get(f.id)!}
                    types={work.types}
                    change={(type) => labelFiles([f.id], type)}
                  />
                </div>
                <div className="row-tools" onClick={(e) => e.stopPropagation()}>
                  {candidate && (
                    <button
                      className="tool pin-toggle"
                      title={pinLabel}
                      aria-label={pinLabel}
                      aria-pressed={pinned}
                      onClick={() => pin(f.id)}
                    >
                      {pinned ? <PinOff size={16} /> : <Pin size={16} />}
                    </button>
                  )}
                  {!f.hidden && (
                    <Tool label={t.later + ' · ' + name} onClick={() => defer([f.id])}>
                      <Clock3 size={16} />
                    </Tool>
                  )}
                  <Tool
                    className="open-preview"
                    label={t.previewFile + name}
                    onClick={() => showPreview(f.id)}
                  >
                    <Eye size={17} />
                  </Tool>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </>
  )
}
