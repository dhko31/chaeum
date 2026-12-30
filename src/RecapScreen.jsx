import { useMemo, useState } from 'react'
import { dateKey } from './chaeum_storage.js'
import { displayAmount } from './nutrientFact.js'
import { amountText } from './amountText.js'
import DrinkVessel from './DrinkVessel.jsx'
import { vesselSource } from './containerViz.js'
import { QualityDisclosure } from './NutrientViz.jsx'
import { buildRecap, recapDay } from './recap.js'

const NUTRIENT_OPTIONS = [
  { id: 'proteinG', label: '단백질', unit: 'g', missing: 'proteinMissing' },
  { id: 'caffeineMg', label: '카페인', unit: 'mg', missing: 'caffeineMissing' },
  { id: 'sugarG', label: '총당류', unit: 'g', missing: 'sugarMissing' },
]

function clockText(min) {
  if (!Number.isInteger(min) || min < 0 || min >= 1440) return '시각 미확인'
  const h = Math.floor((min || 0) / 60)
  const m = (min || 0) % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

function dayLabel(date) {
  return parseDateLabel(date)
}

function parseDateLabel(date) {
  const [, month, day] = date.split('-')
  return `${Number(month)}/${Number(day)}`
}

function nutrientText(value, unit) {
  return value == null ? '미확인' : `${displayAmount(value)}${unit}`
}

function DayChart({ days, nutrient }) {
  const recordedValues = days.filter((day) => day.recorded && day[nutrient.id] != null).map((day) => day[nutrient.id])
  const max = Math.max(...recordedValues, 1)
  return (
    <div className="recap-chart" role="img" aria-label={`${nutrient.label} 날짜별 기록`}>
      {days.map((day) => {
        const value = day.recorded ? day[nutrient.id] : null
        const height = value == null ? 0 : Math.max((value / max) * 100, value > 0 ? 6 : 0)
        return (
          <div key={day.date} className={`recap-bar${day.recorded ? '' : ' empty'}`}>
            <span className="recap-bar-value">{day.recorded ? nutrientText(value, nutrient.unit) : '기록 없음'}</span>
            <span className="recap-bar-track">
              {day.recorded && <span className={`recap-bar-fill ${nutrient.id}`} style={{ height: `${height}%` }} />}
            </span>
            <span className="recap-bar-date">{dayLabel(day.date)}</span>
          </div>
        )
      })}
    </div>
  )
}

export default function RecapScreen({ entries }) {
  const today = dateKey()
  const [days, setDays] = useState(7)
  const [nutrientId, setNutrientId] = useState('proteinG')
  const [selectedDate, setSelectedDate] = useState(today)
  const recap = useMemo(() => buildRecap(entries, { today, days }), [entries, today, days])
  const nutrient = NUTRIENT_OPTIONS.find((item) => item.id === nutrientId)
  const selected = recapDay(recap, selectedDate) || recap.daySummaries[recap.daySummaries.length - 1]
  const incomplete = recap.totals[nutrient.missing] > 0

  return (
    <main className="app">
      <header>
        <a className="back" href="#home">‹ 홈으로</a>
        <h1>나의 음료 리캡</h1>
      </header>

      <section className="card">
        <p className="note">음료 기록만 모아 보여 줍니다. 전체 식단이나 건강 상태를 판단하지 않습니다.</p>
        <div className="portions" role="group" aria-label="기간">
          <button type="button" className={days === 7 ? 'portion active' : 'portion'} aria-pressed={days === 7}
            onClick={() => setDays(7)}>최근 7일</button>
          <button type="button" className={days === 30 ? 'portion active' : 'portion'} aria-pressed={days === 30}
            onClick={() => setDays(30)}>최근 30일</button>
        </div>
        <p className="note">기록한 날 {recap.recordedDayCount}일 · 기록 없는 날 {recap.emptyDayCount}일. 기록하지 않은 날은 0으로 치지 않습니다.</p>
      </section>

      <section className="card">
        <div className="portions" role="group" aria-label="성분">
          {NUTRIENT_OPTIONS.map((item) => (
            <button key={item.id} type="button" className={nutrientId === item.id ? 'portion active' : 'portion'}
              aria-pressed={nutrientId === item.id} onClick={() => setNutrientId(item.id)}>{item.label}</button>
          ))}
        </div>
        <p className="note">
          기록된 {nutrient.label} 수치 합계 {recap.totals.recorded ? nutrientText(recap.totals[nutrient.id], nutrient.unit) : '기록 없음'}
          {incomplete ? ' · 미입력·미만 표시를 숫자 합계에서 제외했습니다.' : ''}
        </p>
        <DayChart days={recap.daySummaries} nutrient={nutrient} />
        <QualityDisclosure quality={recap.totals.quality} title="선택 기간 출처 구성" />
      </section>

      <section className="card">
        <h2>날짜별 기록</h2>
        <div className="recap-dates">
          {recap.daySummaries.map((day) => (
            <button key={day.date} type="button"
              className={selected?.date === day.date ? 'portion active' : 'portion'}
              aria-pressed={selected?.date === day.date}
              onClick={() => setSelectedDate(day.date)}>
              {dayLabel(day.date)}{day.recorded ? ` · ${day.count}` : ' · 없음'}
            </button>
          ))}
        </div>
        {selected && !selected.recorded && <p className="note">{selected.date}에는 음료 기록이 없습니다. 이 날을 0으로 보지 않습니다.</p>}
        {selected?.recorded && (
          <>
            <p className="note">
              {selected.date} · 기록 단백질 {nutrientText(selected.proteinG, 'g')}
              {selected.proteinMissing ? ` · 단백질 미확인 ${selected.proteinMissing}잔` : ''}
              {' · '}기록 카페인 {nutrientText(selected.caffeineMg, 'mg')}
              {selected.caffeineMissing ? ` · 카페인 미확인 ${selected.caffeineMissing}잔` : ''}
              {' · '}기록 총당류 {nutrientText(selected.sugarG, 'g')}
              {selected.sugarMissing ? ` · 당류 미확인 ${selected.sugarMissing}잔` : ''}
            </p>
            <QualityDisclosure quality={selected.quality} title="선택한 날짜 출처 구성" />
            <ul className="timeline">
              {selected.entries.map((entry) => (
                <li key={entry.id}>
                  <DrinkVessel drink={vesselSource(null, entry)} drankMl={entry.drankMl} portion={entry.portion} size="sm" />
                  <span className="when">{clockText(entry.timeMin)} {entry.name}<small>{amountText(entry)}</small></span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section className="card">
        <h2>기록 시간대</h2>
        {recap.entries.length === 0 && <p className="note">이 기간에 음료 기록이 없습니다.</p>}
        <ul className="timeline">
          {recap.entries.map((entry) => (
            <li key={`time-${entry.id}`}>
              <span className="when">{entry.date} {clockText(entry.timeMin)} {entry.name}<small>{amountText(entry)}</small></span>
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <h2>자주 기록한 음료</h2>
        {recap.frequent.length === 0 && <p className="note">이 기간에 기록한 음료가 없습니다.</p>}
        <ul className="list">
          {recap.frequent.map((item) => (
            <li key={item.name}><span className="what">{item.name}</span><span>{item.count}회</span></li>
          ))}
        </ul>
      </section>

      <section className="card">
        <h2>미확인 기록</h2>
        <p className="note">단백질 미확인 {recap.totals.proteinMissing}잔 · 카페인 미확인 {recap.totals.caffeineMissing}잔 · 총당류 미확인 {recap.totals.sugarMissing}잔</p>
        <p className="note">미확인·미만 표시는 0으로 바꾸지 않습니다. 수치 합계에는 추정값도 포함될 수 있으며 출처 구성에서 구분합니다.</p>
      </section>
    </main>
  )
}
