import { useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { key, newName, type Entry, type Workspace } from './model'
import { changeFiles, isExercise, suggestedNumber, validName } from './organize'
import { Reorder } from './Reorder'
import { DestinationFields } from './Setup'
import { t } from './text'
import { Dialog } from './UI'

export function Editor({
  file,
  finish,
}: {
  file: Entry
  finish: (value?: string, advance?: boolean) => void
}) {
  const [name, set] = useState(file.stem)
  const typedExt = file.ext && name !== file.stem && key(name).endsWith(key(file.ext))
  const stem = typedExt ? name.slice(0, -file.ext.length) : name
  const valid = validName(stem) && stem.length + file.ext.length <= 255
  return (
    <div className="editor" onClick={(e) => e.stopPropagation()}>
      <input
        className="edit-name"
        aria-label={t.newName}
        aria-invalid={!valid}
        value={name}
        autoFocus
        dir="auto"
        title={valid ? t.renameHint : t.invalid}
        onFocus={(e) => e.target.select()}
        onChange={(e) => set(e.target.value)}
        onBlur={() => finish(valid ? stem : undefined)}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return
          if (e.key === 'Escape') {
            e.preventDefault()
            finish()
          }
          if (e.key === 'Enter') {
            e.preventDefault()
            if (valid) finish(stem, true)
          }
        }}
      />
      {!typedExt && <span className="truncate">{file.ext}</span>}
      {!valid && <div className="invalid">{t.invalid}</div>}
    </div>
  )
}

interface RenameProps {
  work: Workspace
  save: (next: Workspace) => void
  close: () => void
}

export function Batch({
  work,
  files,
  save,
  close,
  addCourse,
}: RenameProps & { files: Entry[]; addCourse: () => void }) {
  const [items, set] = useState(files)
  const [[course, type], destination] = useState([
    files[0].course || work.courses[0]?.id || '',
    files[0].type,
  ])
  const [from, number] = useState<string>()
  const courseName = work.courses.find((c) => c.id === course)?.name || ''
  const prefix = key(courseName + '_' + type).replace(/\s+/g, '_')
  const start = from ?? String(suggestedNumber(work, items, course, type, prefix))
  const names = items.map((_, i) => prefix + (Number(start) + i))
  const valid = names.every((n, i) => validName(n) && n.length + items[i].ext.length <= 255)
  function apply() {
    const updates = new Map(
      items.map((file, i) => [
        file.id,
        { ...file, course, type, folder: undefined, stem: names[i], linkedTo: undefined },
      ]),
    )
    save(changeFiles(work, (f) => updates.get(f.id) || f))
  }
  if (!work.courses.length)
    return (
      <Dialog title={t.batch} close={close}>
        <p>{t.needCourse}</p>
        <div className="end">
          <button className="btn primary" onClick={addCourse}>
            {t.addCourse}
          </button>
        </div>
      </Dialog>
    )
  return (
    <Dialog title={t.batch} close={close} wide>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (valid) apply()
        }}
      >
        <div className="fields">
          <DestinationFields
            {...{ work, course, type }}
            change={(c, v) => {
              destination([c, v])
              number(undefined)
            }}
          />
          <label className="start">
            {t.start}
            <input
              type="number"
              min="1"
              max="999999999"
              required
              value={start}
              onChange={(e) => number(e.target.value)}
            />
          </label>
        </div>
        <p className={valid ? '' : 'danger'}>{valid ? t.reorder : t.invalid}</p>
        <div className="order-row labels">
          <span />
          <span />
          <span>{t.before}</span>
          <span />
          <span>{t.after}</span>
          <span />
        </div>
        <Reorder
          items={items}
          set={set}
          render={(file, i) => (
            <>
              <bdi className="truncate" title={newName(file)}>
                {newName(file)}
              </bdi>
              <ArrowRight size={15} />
              <bdi className="truncate changed" title={names[i] + file.ext}>
                {names[i] + file.ext}
              </bdi>
            </>
          )}
        />
        <div className="end">
          <button type="button" className="btn" onClick={close}>
            {t.cancel}
          </button>
          <button className="btn primary" disabled={!valid}>
            {t.apply}
          </button>
        </div>
      </form>
    </Dialog>
  )
}

function looksLikeAnswer(file: Entry) {
  return (
    file.type === 'solution' ||
    /(?:^|[\\s_.-])(sol(?:ution)?s?|correction|corrig[ée]|answer|حل)(?:$|[^a-z])/i.test(file.stem)
  )
}

export function LinkSolution({
  work,
  file,
  checked,
  save,
  close,
}: RenameProps & { file?: Entry; checked: Entry[] }) {
  const files = work.files.filter((f) => !f.hidden)
  const pair = checked.length === 2 ? checked : []
  const prior = files.find((f) => f.linkedTo === file?.id && !!file)
  const answer =
    prior ||
    (file?.linkedTo ? file : pair.find(looksLikeAnswer)) ||
    (pair.length
      ? isExercise(pair[1])
        ? pair[0]
        : pair[1]
      : file && looksLikeAnswer(file)
        ? file
        : undefined)
  const exercises = files.filter((f) => isExercise(f) && f !== answer)
  const first =
    files.find((f) => answer?.linkedTo === f.id) ||
    pair.find((f) => f !== answer) ||
    (file !== answer ? file : undefined) ||
    (exercises.length === 1 ? exercises[0] : undefined)
  const [exercise, choose] = useState(first?.id || '')
  const [solution, select] = useState(answer?.id || '')
  const [kind, setKind] = useState(
    first?.type === 'exam' || /exam|امتحان/i.test(first?.stem || '') ? 'exam' : 'td',
  )
  const question = files.find((f) => f.id === exercise)
  const response = files.find((f) => f.id === solution)
  const stem = (question?.stem || '') + '_solution'
  const valid = validName(stem) && stem.length + (response?.ext.length || 0) <= 255
  const option = (f: Entry) => (
    <option key={f.id} value={f.id}>
      {newName(f)}
      {f.path !== f.name ? ' — ' + f.path : ''}
    </option>
  )
  const canSave = !!(question && response && valid && question !== response)
  function submit() {
    if (!question || !response || !canSave) return
    save(
      changeFiles(work, (f) => {
        if (f === question)
          return { ...f, type: kind, folder: f.course ? undefined : f.folder, linkedTo: undefined }
        if (f === response)
          return {
            ...f,
            type: 'solution',
            course: question.course,
            folder: question.course ? undefined : f.folder,
            linkedTo: question.id,
            stem,
          }
        return f
      }),
    )
  }
  return (
    <Dialog title={t.pair} close={close}>
      {files.length < 2 ? (
        <p>{t.noPairs}</p>
      ) : (
        <>
          <div className="switcher" aria-label={t.problemKind}>
            {['td', 'exam'].map((type) => (
              <button key={type} className={kind === type ? 'on' : ''} onClick={() => setKind(type)}>
                {t.defaultTypes[type]}
              </button>
            ))}
          </div>
          <label>
            {t.question}
            <select
              value={exercise}
              aria-label={t.question}
              onChange={(e) => {
                const id = e.target.value
                choose(id)
                const entry = files.find((f) => f.id === id)
                if (entry && isExercise(entry)) setKind(entry.type)
              }}
            >
              <option value="">{t.choosePair}</option>
              {files.filter((f) => f.id !== solution).map(option)}
            </select>
          </label>
          <label>
            {t.answer}
            <select aria-label={t.answer} value={solution} onChange={(e) => select(e.target.value)}>
              <option value="">{t.choosePair}</option>
              {files.filter((f) => f.id !== exercise).map(option)}
            </select>
          </label>
          {question && response && (
            <button
              type="button"
              className="link swap"
              onClick={() => {
                choose(solution)
                select(exercise)
                setKind(response.type === 'exam' || /exam|امتحان/i.test(response.stem) ? 'exam' : 'td')
              }}
            >
              {t.swap}
            </button>
          )}
          <p>{t.pairHelp}</p>
          {question && response && (
            <div className="pair-output">
              <small>{t.result}</small>
              <bdi className="truncate changed">{stem + response.ext}</bdi>
              {!valid && <small className="danger">{t.invalid}</small>}
            </div>
          )}
        </>
      )}
      <div className="end">
        {response?.linkedTo && (
          <button
            className="link"
            onClick={() =>
              save(changeFiles(work, (f) => (f === response ? { ...f, linkedTo: undefined } : f)))
            }
          >
            {t.unlink}
          </button>
        )}
        <div className="grow" />
        <button className="btn" onClick={close}>
          {t.cancel}
        </button>
        <button className="btn primary" disabled={!canSave} onClick={submit}>
          {t.link}
        </button>
      </div>
    </Dialog>
  )
}
