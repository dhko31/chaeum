import { useState } from 'react'
import { proteinConsumed } from './chaeum_core.js'
import { amountText } from './amountText.js'
import { sourceText } from './reliability.js'

const EMPTY = { name: '', basis: 'whole', volume: '', serving: '', protein: '', sugar: '', caffeine: '' }

// 빈칸은 0이 아니라 미입력으로 둔다. 0을 적으면 실제 0이다.
const toOptionalNumber = (text) => (text.trim() === '' ? null : Number(text))
const inRange = (n, max) => Number.isFinite(n) && n >= 0 && n <= max
const fieldText = (value) => (value == null ? '' : String(value))

// 입력값 검사와 환산. 문제가 있으면 { error }, 괜찮으면 { drink }를 돌려준다.
function readForm(form) {
  const name = form.name.trim()
  const protein = toOptionalNumber(form.protein)
  const caffeine = toOptionalNumber(form.caffeine)
  const volume = toOptionalNumber(form.volume)
  const serving = toOptionalNumber(form.serving)
  const sugar = toOptionalNumber(form.sugar)
  const per100 = form.basis === 'per100'
  if (!name) return { error: '음료 이름을 적어주세요.' }
  if (per100 && !(inRange(volume, 2000) && volume > 0)) return { error: '한 병의 용량을 1~2000mL 사이로 적어주세요.' }
  if (!per100 && serving !== null && !(inRange(serving, 2000) && serving > 0)) return { error: '한 잔 용량은 1~2000mL 사이로 적어주세요.' }
  if (protein !== null && !inRange(protein, 100)) return { error: '단백질은 0~100 사이 숫자로 적어주세요.' }
  if (sugar !== null && !inRange(sugar, 200)) return { error: '당류는 0~200 사이 숫자로 적어주세요.' }
  if (caffeine !== null && !inRange(caffeine, 1000)) return { error: '카페인은 0~1000 사이 숫자로 적어주세요.' }
  // 100mL당 숫자를 한 병 기준으로 바꾼다. 당류도 단백질과 계산 방법이 같다.
  const perBottle = (g) => (g == null ? null : (per100 ? proteinConsumed(g, 100, volume) : g))
  const drink = {
    name,
    proteinG: perBottle(protein),
    sugarG: perBottle(sugar),
    caffeineMg: caffeine,
    servingMl: per100 ? volume : serving,
  }
  if (![drink.proteinG, drink.sugarG, drink.caffeineMg].some((n) => n != null)) {
    return { error: '단백질, 당류, 카페인 중 하나는 적어 주세요. 0도 입력할 수 있어요.' }
  }
  return { drink }
}

export default function DrinkScreen({ drinks, onSave, onDelete }) {
  const [form, setForm] = useState(EMPTY)
  const [editingId, setEditingId] = useState(null) // null이면 새로 추가하는 중
  const [message, setMessage] = useState(null)

  // 글자를 고치기 시작하면 이전 안내 문구는 지운다.
  const set = (key) => (e) => { setForm({ ...form, [key]: e.target.value }); setMessage(null) }
  const preview = form.basis === 'per100' ? readForm(form).drink : null

  function reset() {
    setForm(EMPTY)
    setEditingId(null)
  }

  function submit(e) {
    e.preventDefault()
    const { error, drink } = readForm(form)
    if (error) return setMessage({ error: true, text: error })
    onSave({ id: editingId ?? crypto.randomUUID(), ...drink })
    setMessage({ text: `'${drink.name}'을(를) ${editingId ? '고쳤어요' : '추가했어요'}.` })
    reset()
  }

  function startEdit(d) {
    setEditingId(d.id)
    setForm({
      ...EMPTY,
      name: d.name,
      serving: fieldText(d.servingMl),
      protein: fieldText(d.proteinG),
      sugar: fieldText(d.sugarG),
      caffeine: fieldText(d.caffeineMg),
    })
    setMessage(null)
    window.scrollTo({ top: 0 })
  }

  function remove(d) {
    if (!window.confirm(`'${d.name}'을(를) 목록에서 지울까요? 이미 마신 기록은 그대로 남아요.`)) return
    onDelete(d.id)
    if (editingId === d.id) reset()
    setMessage({ text: `'${d.name}'을(를) 지웠어요.` })
  }

  return (
    <main className="app">
      <header>
        <a className="back" href="#home">‹ 홈으로</a>
        <h1>내 음료</h1>
        <span className="home-links">
          <a href="#scan">라벨 스캔</a>
          <a href="#catalog">제품 찾기</a>
        </span>
      </header>

      <form className="card" onSubmit={submit} noValidate>
        <h2>{editingId ? '음료 고치기' : '새 음료 추가'}</h2>
        <label>이름
          <input value={form.name} onChange={set('name')} maxLength={60} placeholder="예: 내가 마시는 단백질 음료" />
        </label>
        <fieldset>
          <legend>라벨의 영양정보는 무엇 기준인가요?</legend>
          <label><input type="radio" name="basis" value="whole" checked={form.basis === 'whole'} onChange={set('basis')} />한 병(캔) 전체</label>
          <label><input type="radio" name="basis" value="per100" checked={form.basis === 'per100'} onChange={set('basis')} />100mL당</label>
        </fieldset>
        {form.basis === 'per100' ? (
          <label>한 병의 용량 (mL)
            <input value={form.volume} onChange={set('volume')} inputMode="decimal" placeholder="예: 250" />
          </label>
        ) : (
          <label>한 잔(병) 용량 (mL) · 모르면 비워두세요
            <input value={form.serving} onChange={set('serving')} inputMode="decimal" placeholder="예: 250" />
          </label>
        )}
        <label>단백질 (g) · 모르면 비워두세요
          <input value={form.protein} onChange={set('protein')} inputMode="decimal" placeholder="미입력" />
        </label>
        <label>당류 (g) · 라벨의 총당류, 모르면 비워두세요
          <input value={form.sugar} onChange={set('sugar')} inputMode="decimal" placeholder="미입력" />
        </label>
        {preview && <p className="note">한 병 기준으로 {amountText(preview)}. 이렇게 저장돼요.</p>}
        <label>한 병(잔)에 든 카페인 총량 (mg) · 모르면 비워두세요
          <input value={form.caffeine} onChange={set('caffeine')} inputMode="decimal" placeholder="미입력" />
        </label>
        {message && <p className={message.error ? 'alert over' : 'alert ok'} role="status">{message.text}</p>}
        <button className="primary" type="submit">{editingId ? '고친 내용 저장' : '추가하기'}</button>
        {editingId && <button className="plain" type="button" onClick={() => { reset(); setMessage(null) }}>취소</button>}
      </form>

      <section className="card">
        <h2>목록 {drinks.length}개</h2>
        {drinks.length === 0 && <p className="note">아직 음료가 없어요. 위에서 추가해 보세요.</p>}
        <ul className="list">
          {drinks.map((d) => (
            <li key={d.id}>
              <span className="what">{d.name}{d.sample && ' (예시)'}{d.brand && !d.sample && !d.name.includes(d.brand) ? ` · ${d.brand}` : ''}{d.version && !d.name.includes(d.version) ? ` · ${d.version}` : ''}<small>{amountText(d)}</small><small>{sourceText(d.source)}</small></span>
              <button type="button" aria-label={`${d.name} 고치기`} onClick={() => startEdit(d)}>고치기</button>
              <button type="button" aria-label={`${d.name} 지우기`} onClick={() => remove(d)}>지우기</button>
            </li>
          ))}
        </ul>
      </section>
    </main>
  )
}
