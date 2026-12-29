import { Copy, Eye, EyeOff } from 'lucide-react'
import { t } from './text'
import type { Entry } from './model'

export function DuplicateTools({
  files,
  set,
}: {
  files: Entry[]
  set: (ids: string[], hide: boolean) => void
}) {
  const hidden = files.filter((f) => f.hidden)
  const visible = files.filter((f) => !f.hidden)
  return (
    <div className="dupe-tools">
      <p>
        <Copy size={16} />
        {t.dupeHelp}
      </p>
      <div className="cluster">
        {visible.length > 0 && (
          <button
            className="btn small"
            onClick={() =>
              set(
                visible.map((f) => f.id),
                true,
              )
            }
          >
            <EyeOff />
            {t.hideAll}
          </button>
        )}
        {hidden.length > 0 && (
          <button
            className="btn small"
            onClick={() =>
              set(
                hidden.map((f) => f.id),
                false,
              )
            }
          >
            <Eye />
            {t.restoreAll}
          </button>
        )}
      </div>
    </div>
  )
}
