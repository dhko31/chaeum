import { useState } from 'react'
import { amountText, entryHighlight } from './amountText.js'
import { clockText, parseEntryWhen } from './entryTime.js'
import { dateKey } from './dateKey.js'
import DrinkVessel from './DrinkVessel.jsx'
import { vesselSource } from './containerViz.js'

// 기록 한 줄. 홈 타임라인과 리캡이 함께 쓴다. 마신 날짜와 시각을 나중에 고칠 수 있다.
export default function EntryRow({ entry, onWhen, onRemove }) {
  const [form, setForm] = useState(null)
  const [error, setError] = useState('')
  const highlight = entryHighlight(entry)

  function submit(e) {
    e.preventDefault()
    const result = parseEntryWhen(form)
    if (result.error) return setError(result.error)
    setForm(null)
    onWhen(entry.id, result.when)
  }

  function open() {
    setError('')
    setForm(form ? null : { date: entry.date, time: Number.isInteger(entry.timeMin) && entry.timeMin >= 0 && entry.timeMin < 1440 ? clockText(entry.timeMin) : '' })
  }

  return (
    <li className="entry">
      <div className="entry-main">
        <DrinkVessel drink={vesselSource(null, entry)} drankMl={entry.drankMl} portion={entry.portion} size="sm" />
        <span className="when">{clockText(entry.timeMin)} {entry.name}<small>{amountText(entry)}</small></span>
        <span className={`entry-highlight ${highlight.className}`}>{highlight.text}</span>
      </div>
      <div className="entry-actions">
        <button type="button" aria-expanded={form != null} aria-label={`${entry.name} 마신 시각 고치기`} onClick={open}>시각 고치기</button>
        <button type="button" aria-label={`${entry.name} 기록 삭제`} onClick={() => onRemove(entry.id)}>삭제</button>
      </div>
      {form && (
        <form className="entry-when" onSubmit={submit} noValidate>
          <label>날짜
            <input type="date" value={form.date} max={dateKey()} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </label>
          <label>시각
            <input type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} />
          </label>
          <button type="submit" className="primary">저장</button>
          {error && <p className="alert over" role="alert">{error}</p>}
        </form>
      )}
    </li>
  )
}
