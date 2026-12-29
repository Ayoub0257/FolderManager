import { ArrowRight, Files, FolderOpen, FolderPlus, Keyboard, ShieldCheck, Tags } from 'lucide-react'
import { FolderArt } from './FolderArt'
import { t } from './text'
import { Dialog } from './UI'
import './welcome.css'

export function Welcome({
  choose,
  folder,
  sample,
  start,
}: {
  choose: () => void
  folder: () => void
  sample: () => void
  start: () => void
}) {
  return (
    <main className="center welcome">
      <div className="entry">
        <h1>{t.intro}</h1>
        <p>{t.introHint}</p>
        <div className="drop">
          <FolderArt />
          <h2>{t.drop}</h2>
          <p>{t.formats}</p>
          <div className="choices">
            <button className="btn primary" onClick={choose}>
              <Files />
              {t.chooseFiles}
            </button>
            <button className="btn" onClick={folder}>
              <FolderOpen />
              {t.chooseFolder}
            </button>
          </div>
        </div>
        <div className="alternatives">
          <button className="link" onClick={sample}>
            {t.sample}
            <ArrowRight size={16} />
          </button>
          <i className="divider" />
          <button onClick={start}>
            <FolderPlus size={16} />
            {t.startEmpty}
          </button>
        </div>
        <p className="privacy">
          <ShieldCheck size={17} />
          {t.private}
        </p>
      </div>
    </main>
  )
}

export function Guide({ close, shortcuts }: { close: () => void; shortcuts: () => void }) {
  return (
    <Dialog title={t.guide} close={close}>
      <ol className="guide">
        {t.steps.map(([step, detail]) => (
          <li key={step}>
            <strong>{step}</strong>
            <p>{detail}</p>
          </li>
        ))}
      </ol>
      <div className="category-tip">
        <Tags />
        <p>{t.categoryGuide}</p>
      </div>
      <div className="end">
        <button className="link" onClick={shortcuts}>
          <Keyboard />
          {t.shortcuts}
        </button>
        <div className="grow" />
        <button className="btn primary" onClick={close}>
          {t.gotIt}
        </button>
      </div>
    </Dialog>
  )
}
