import { useEffect, useState } from 'react'
import { dailySummary, cutoffMinutes, fmtTime } from './chaeum_core.js'
import { DRINKS_KEY, ENTRIES_KEY, dateKey, loadDrinks, loadEntries, saveList } from './chaeum_storage.js'
import { amountText } from './amountText.js'
import DrinkScreen from './DrinkScreen.jsx'

// 내 설정: 나중에 온보딩 화면에서 입력받는다. bedtimeMin 0 = 밤 12시 취침
const PROFILE = { proteinGoalG: 65, bedtimeMin: 0, timeAlerts: true, pregnant: false }

const NAV = [
  { id: 'home', label: '홈', href: '#home' },
  { id: 'drinks', label: '음료 추가', href: '#drinks' },
  { id: 'routine', label: '루틴' },
  { id: 'report', label: '리포트' },
]

function gaugePercent(ratio) {
  return Math.min(Math.max(ratio ?? 0, 0), 1) * 100
}

function clockText(min) {
  const h = Math.floor(min / 60)
  const m = min % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

function timelineAmount(entry) {
  if (entry.proteinG) return `단백질 +${entry.proteinG}g`
  if (entry.caffeineMg) return '카페인'
  if (entry.sugarG == null) return '당류 미입력'
  return `당류 ${entry.sugarG}g`
}

// 게이지 한 줄: 막대는 100%에서 멈추고, 숫자는 dailySummary 값을 그대로 보여준다.
function Gauge({ title, value, goal, unit, ratio, kind, note }) {
  const percent = gaugePercent(ratio)
  return (
    <div className="gauge">
      <div className="row">
        <h2>{title}</h2>
        <span className="value">{value}{unit} <small>/ {goal}{unit}</small></span>
      </div>
      <div className="track" role="progressbar" aria-label={title}
        aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)}>
        <div className={`fill ${kind}`} style={{ width: `${percent}%` }} />
      </div>
      <p className={kind === 'over' ? 'note over-text' : 'note'}>{note}</p>
    </div>
  )
}

export default function App() {
  // 지금까지의 모든 기록. 처음 열 때 저장된 것을 불러온다.
  const [allEntries, setAllEntries] = useState(loadEntries)
  // 내 음료 목록. '내 음료' 화면에서 추가하고 고친다.
  const [drinks, setDrinks] = useState(loadDrinks)
  // 지금 보는 화면: 주소 끝이 #drinks면 '내 음료', 아니면 홈
  const [hash, setHash] = useState(window.location.hash)
  const [today, setToday] = useState(() => dateKey())
  const [saveFailed, setSaveFailed] = useState(false)

  // 화면에는 오늘 기록만 보여준다. 지난 기록은 지우지 않고 남겨 두어 나중에 주간 리포트에 쓴다.
  const entries = allEntries.filter((e) => e.date === today)
  const summary = dailySummary(entries, PROFILE)
  const todayText = new Date(`${today}T00:00`).toLocaleDateString('ko-KR', {
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  })

  useEffect(() => {
    // 앱을 켜 둔 채 자정이 지나면 새 날짜로 넘어간다.
    const checkDate = () => setToday(dateKey())
    const timer = setInterval(checkDate, 30_000)
    document.addEventListener('visibilitychange', checkDate)
    // 다른 탭에서 기록하면 이 탭에도 반영한다.
    const syncTabs = () => { setAllEntries(loadEntries()); setDrinks(loadDrinks()) }
    window.addEventListener('storage', syncTabs)
    // 화면 이동: 주소가 바뀌면 화면을 바꾸고 맨 위로 올린다. 브라우저 뒤로 가기도 된다.
    const changeScreen = () => { setHash(window.location.hash); window.scrollTo({ top: 0 }) }
    window.addEventListener('hashchange', changeScreen)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', checkDate)
      window.removeEventListener('storage', syncTabs)
      window.removeEventListener('hashchange', changeScreen)
    }
  }, [])

  // 기록이 바뀔 때마다 화면과 저장소를 함께 바꾼다.
  function update(next) {
    setAllEntries(next)
    setSaveFailed(!saveList(ENTRIES_KEY, next))
  }

  function updateDrinks(next) {
    setDrinks(next)
    setSaveFailed(!saveList(DRINKS_KEY, next))
  }

  // 같은 id가 있으면 고치고, 없으면 맨 뒤에 추가한다.
  function saveDrink(drink) {
    const exists = drinks.some((d) => d.id === drink.id)
    updateDrinks(exists ? drinks.map((d) => (d.id === drink.id ? drink : d)) : [...drinks, drink])
  }

  function addEntry(drink) {
    const now = new Date()
    setToday(dateKey(now))
    update([...allEntries, {
      id: crypto.randomUUID(),
      date: dateKey(now),
      name: drink.name,
      proteinG: drink.proteinG,
      sugarG: drink.sugarG ?? null,
      caffeineMg: drink.caffeineMg,
      timeMin: now.getHours() * 60 + now.getMinutes(),
    }])
  }

  function removeEntry(id) {
    update(allEntries.filter((e) => e.id !== id))
  }

  const warning = saveFailed && (
    <p className="alert over" role="alert">저장하지 못했어요. 새로고침하면 사라질 수 있어요.</p>
  )

  if (hash === '#drinks') {
    return (
      <>
        {warning}
        <DrinkScreen drinks={drinks} onSave={saveDrink} onDelete={(id) => updateDrinks(drinks.filter((d) => d.id !== id))} />
      </>
    )
  }

  const caffeineNote = summary.overLimit
    ? `오늘 카페인이 권고량 ${summary.caffeineLimitMg}mg을 넘었어요.`
    : '식약처 성인 최대 권고량 기준 · 민감하면 더 낮게 설정'
  const sugarNote = summary.sugarOver
    ? `오늘 음료로 마신 당이 ${summary.sugarLimitG}g을 넘었어요.`
    : 'WHO 권고 50g 기준 · 식사와 간식은 빠진 참고용'

  return (
    <div className="shell">
      <main className="app">
        <header>
          <p className="date">{todayText}</p>
          <h1>오늘 마신 것</h1>
        </header>

        {warning}

        <section className="card">
          <Gauge title="단백질 · 채우기" value={summary.proteinG} goal={PROFILE.proteinGoalG} unit="g"
            ratio={summary.proteinRatio} kind="protein"
            note="하루 권장섭취량 기준 · 식사로 먹은 단백질은 빠져 있어요" />
          <Gauge title="카페인 · 넘지 않기" value={summary.caffeineMg} goal={summary.caffeineLimitMg} unit="mg"
            ratio={summary.caffeineRatio} kind={summary.overLimit ? 'over' : 'caffeine'}
            note={caffeineNote} />
          <Gauge title="음료로 마신 당 · 넘지 않기" value={summary.sugarG} goal={summary.sugarLimitG} unit="g"
            ratio={summary.sugarRatio} kind={summary.sugarOver ? 'over' : 'sugar'}
            note={sugarNote} />
          {summary.sugarMissingCount > 0 && (
            <p className="alert">당류를 적지 않은 음료 {summary.sugarMissingCount}잔은 합계에서 빠져 있어요.</p>
          )}
        </section>

        <section className="card">
          <div className="row">
            <h2>내 음료 원탭 추가</h2>
            <a href="#drinks">전체 보기</a>
          </div>
          {drinks.length === 0 && <p className="note">음료가 없어요. 오른쪽 위에서 추가해 보세요.</p>}
          <div className="drinks">
            {drinks.map((d) => (
              <button key={d.id} type="button" onClick={() => addEntry(d)}>
                <strong>{d.name}</strong>
                <span className={d.proteinG ? 'protein-text' : 'caffeine-text'}>
                  {amountText(d)}{d.sample && ' · 예시'}
                </span>
              </button>
            ))}
          </div>
        </section>

        <section className="card">
          <h2>타임라인</h2>
          {entries.length === 0 && <p className="note">아직 기록이 없어요. 위에서 음료를 눌러보세요.</p>}
          <ul className="timeline">
            {entries.map((e) => (
              <li key={e.id}>
                <span className="when">{clockText(e.timeMin)} {e.name}<small>{amountText(e)}</small></span>
                <span className={e.proteinG ? 'protein-text' : 'caffeine-text'}>{timelineAmount(e)}</span>
                <button type="button" aria-label={`${e.name} 기록 삭제`} onClick={() => removeEntry(e.id)}>삭제</button>
              </li>
            ))}
          </ul>
          {summary.lateCaffeineCount > 0 && (
            <p className="alert" role="status">
              {fmtTime(cutoffMinutes(PROFILE.bedtimeMin))} 이후에 마신 카페인이 있어요. 오늘 밤 잠들기 어려울 수 있어요.
            </p>
          )}
        </section>
      </main>

      <nav className="tabbar" aria-label="주요 화면">
        {NAV.map((item) => (
          item.href ? (
            <a key={item.id} href={item.href} className={item.id === 'home' ? 'tab active' : 'tab'}
              aria-current={item.id === 'home' ? 'page' : undefined}>
              {item.label}
            </a>
          ) : (
            <span key={item.id} className="tab">{item.label}</span>
          )
        ))}
      </nav>
    </div>
  )
}
