import { t } from './text'
import { Dialog } from './UI'

export function Shortcuts({ close }: { close: () => void }) {
  return (
    <Dialog title={t.shortcuts} close={close}>
      {t.bindings.map(([label, keys]) => (
        <div key={label} className="row binding">
          <span>{label}</span>
          <kbd>{keys}</kbd>
        </div>
      ))}
      <p>{t.guard}</p>
    </Dialog>
  )
}
