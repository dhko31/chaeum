import { useMemo, useState } from 'react'
import { amountText } from './amountText.js'
import { compareDrinkChoices, intakeFromDrink, portionFromMl, remainingIntake } from './chaeum_core.js'

const PORTIONS = [
  { value: 0.5, label: '반 잔' },
  { value: 1, label: '한 잔' },
  { value: 2, label: '두 잔' },
]

const RELIABILITY_TEXT = {
  official: '공식 표기',
  label: '제품 라벨',
  public: '공공 자료',
  secondary: '2차 자료',
  estimated: '추정·예시',
  user: '직접 입력',
}

function nutrientText(value, unit) {
  return value == null ? '미입력' : `${value}${unit}`
}

function deltaText(item, unit) {
  if (!item.comparable) return '비교 불가 · 미입력'
  if (item.delta === 0) return '같음'
  return `${item.delta > 0 ? '+' : ''}${item.delta}${unit}`
}

function sourceText(drink) {
  if (!drink?.source) return '출처 없음'
  const reliability = RELIABILITY_TEXT[drink.source.reliability] || drink.source.reliability
  return `${drink.source.label} · ${reliability}${drink.source.checkedAt ? ` · 확인일 ${drink.source.checkedAt}` : ''}`
}

function PortionPicker({ drink, portion, onPortion, label }) {
  const [custom, setCustom] = useState('')
  const intake = drink ? intakeFromDrink(drink, portion) : null

  function applyCustomMl() {
    const next = portionFromMl(drink.servingMl, Number(custom))
    if (next != null && next > 0) onPortion(next)
  }

  if (!drink) return null
  return (
    <div className="compare-side">
      <h2>{label}</h2>
      <p className="note">{amountText(intake)}{drink.sample && ' · 예시'}</p>
      {drink.servingMl ? (
        <p className="note">한 잔 기준 {drink.servingMl}mL · 지금 선택 {intake.drankMl}mL</p>
      ) : (
        <p className="note">용량이 없어 잔 비율로만 비교합니다.</p>
      )}
      <p className="note">비교 근거 · {sourceText(drink)}</p>
      <div className="portions" role="group" aria-label={`${drink.name} 섭취량`}>
        {PORTIONS.map((item) => (
          <button key={item.value} type="button"
            className={portion === item.value ? 'portion active' : 'portion'}
            aria-pressed={portion === item.value}
            onClick={() => onPortion(item.value)}>
            {item.label}
          </button>
        ))}
      </div>
      {drink.servingMl && (
        <label className="custom-ml">실제 마실 양 (mL)
          <span>
            <input value={custom} onChange={(e) => setCustom(e.target.value)} inputMode="decimal" placeholder={`예: ${drink.servingMl / 2}`} />
            <button type="button" className="plain" onClick={applyCustomMl}>적용</button>
          </span>
        </label>
      )}
    </div>
  )
}

export default function CompareScreen({ drinks, entries, profile, onRecord }) {
  const [leftId, setLeftId] = useState(drinks[0]?.id ?? '')
  const [rightId, setRightId] = useState(drinks[1]?.id ?? '')
  const [leftPortion, setLeftPortion] = useState(1)
  const [rightPortion, setRightPortion] = useState(1)

  const left = drinks.find((d) => d.id === leftId) || null
  const right = drinks.find((d) => d.id === rightId) || null
  const sameDrink = left && right && left.id === right.id
  const result = useMemo(() => {
    if (!left || !right || sameDrink) return null
    return compareDrinkChoices(entries, left, right, leftPortion, rightPortion, profile)
  }, [entries, left, right, leftPortion, rightPortion, profile, sameDrink])

  const leftRemain = result ? remainingIntake(result.leftExpected, profile) : null
  const rightRemain = result ? remainingIntake(result.rightExpected, profile) : null

  return (
    <main className="app">
      <header>
        <a className="back" href="#home">‹ 홈으로</a>
        <h1>음료 비교</h1>
      </header>

      <section className="card">
        <p className="note">내 음료 두 개를 같은 섭취량 기준으로 비교합니다. 기록하기 전에는 오늘 기록이 바뀌지 않습니다.</p>
        {drinks.length < 2 && <p className="alert">비교하려면 음료가 두 개 이상 필요해요.</p>}
        <label className="compare-select">첫 번째 음료
          <select value={leftId} onChange={(e) => { setLeftId(e.target.value); setLeftPortion(1) }}>
            {drinks.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </label>
        <label className="compare-select">두 번째 음료
          <select value={rightId} onChange={(e) => { setRightId(e.target.value); setRightPortion(1) }}>
            {drinks.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </label>
        {sameDrink && <p className="alert">서로 다른 음료를 골라 주세요.</p>}
      </section>

      {result && (
        <>
          <section className="card">
            <div className="compare-grid">
              <PortionPicker key={left.id} drink={left} portion={leftPortion} onPortion={setLeftPortion} label={left.name} />
              <PortionPicker key={right.id} drink={right} portion={rightPortion} onPortion={setRightPortion} label={right.name} />
            </div>
          </section>

          <section className="card">
            <h2>같은 기준의 차이</h2>
            <p className="note">각 음료의 한 잔 함량에 선택한 섭취량을 곱한 값입니다. 두 번째 음료에서 첫 번째 음료를 뺀 차이입니다.</p>
            <table className="compare-table">
              <thead>
                <tr>
                  <th>항목</th>
                  <th>{left.name}</th>
                  <th>{right.name}</th>
                  <th>차이</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th>실제 섭취량</th>
                  <td>{result.nutrients.left.drankMl == null ? '용량 미입력' : `${result.nutrients.left.drankMl}mL`}</td>
                  <td>{result.nutrients.right.drankMl == null ? '용량 미입력' : `${result.nutrients.right.drankMl}mL`}</td>
                  <td>{result.nutrients.left.drankMl == null || result.nutrients.right.drankMl == null
                    ? '비교 불가'
                    : `${Math.round((result.nutrients.right.drankMl - result.nutrients.left.drankMl) * 10) / 10}mL`}</td>
                </tr>
                <tr>
                  <th>단백질</th>
                  <td>{nutrientText(result.nutrients.left.proteinG, 'g')}</td>
                  <td>{nutrientText(result.nutrients.right.proteinG, 'g')}</td>
                  <td>{deltaText(result.nutrients.protein, 'g')}</td>
                </tr>
                <tr>
                  <th>카페인</th>
                  <td>{nutrientText(result.nutrients.left.caffeineMg, 'mg')}</td>
                  <td>{nutrientText(result.nutrients.right.caffeineMg, 'mg')}</td>
                  <td>{deltaText(result.nutrients.caffeine, 'mg')}</td>
                </tr>
                <tr>
                  <th>총당류</th>
                  <td>{nutrientText(result.nutrients.left.sugarG, 'g')}</td>
                  <td>{nutrientText(result.nutrients.right.sugarG, 'g')}</td>
                  <td>{deltaText(result.nutrients.sugar, 'g')}</td>
                </tr>
              </tbody>
            </table>
            {(!result.nutrients.protein.comparable || !result.nutrients.caffeine.comparable || !result.nutrients.sugar.comparable) && (
              <p className="alert">미입력 항목은 0으로 보지 않고 차이를 계산하지 않습니다.</p>
            )}
          </section>

          <section className="card">
            <h2>마신 뒤 예상되는 오늘 기록</h2>
            <p className="note">지금 기록 {result.current.proteinG}g · {result.current.caffeineMg}mg · 총당류 {result.current.sugarG}g</p>
            <dl className="compare">
              <div>
                <dt>{left.name} 후 단백질</dt>
                <dd>{result.current.proteinG}g → {result.leftExpected.proteinG}g</dd>
              </div>
              <div>
                <dt>{left.name} 후 카페인</dt>
                <dd>{result.current.caffeineMg}mg → {result.leftExpected.caffeineMg}mg</dd>
              </div>
              <div>
                <dt>{left.name} 후 총당류</dt>
                <dd>{result.current.sugarG}g → {result.leftExpected.sugarG}g</dd>
              </div>
              <div>
                <dt>{right.name} 후 단백질</dt>
                <dd>{result.current.proteinG}g → {result.rightExpected.proteinG}g</dd>
              </div>
              <div>
                <dt>{right.name} 후 카페인</dt>
                <dd>{result.current.caffeineMg}mg → {result.rightExpected.caffeineMg}mg</dd>
              </div>
              <div>
                <dt>{right.name} 후 총당류</dt>
                <dd>{result.current.sugarG}g → {result.rightExpected.sugarG}g</dd>
              </div>
            </dl>
            <p className={result.leftExpected.overLimit ? 'note over-text' : 'note'}>
              {left.name}: 카페인 권고량까지 {leftRemain.caffeineRoomMg}mg
              {leftRemain.proteinToGoalG != null ? ` · 단백질 목표까지 ${leftRemain.proteinToGoalG}g` : ''}
            </p>
            <p className={result.rightExpected.overLimit ? 'note over-text' : 'note'}>
              {right.name}: 카페인 권고량까지 {rightRemain.caffeineRoomMg}mg
              {rightRemain.proteinToGoalG != null ? ` · 단백질 목표까지 ${rightRemain.proteinToGoalG}g` : ''}
            </p>
            {result.leftExpected.sugarMissingCount > result.current.sugarMissingCount && (
              <p className="alert">{left.name}의 당류가 미입력이라 예상 합계에 더하지 않아요.</p>
            )}
            {result.rightExpected.sugarMissingCount > result.current.sugarMissingCount && (
              <p className="alert">{right.name}의 당류가 미입력이라 예상 합계에 더하지 않아요.</p>
            )}
            <p className="note">라벨에 적힌 당류는 총당류입니다. WHO 유리당 권고는 하루 에너지의 10% 미만이며, 50g은 2,000kcal를 가정한 예시입니다. 사람마다 기준이 달라 이 합계와 바로 비교하지 않아요.</p>
            <p className="note">차이와 예상 합계만 보여 줍니다. 어떤 음료를 마실지는 직접 정하면 됩니다.</p>
            <div className="compare-actions">
              <button type="button" className="primary" onClick={() => onRecord(left, leftPortion)}>{left.name} 기록하기</button>
              <button type="button" className="primary" onClick={() => onRecord(right, rightPortion)}>{right.name} 기록하기</button>
              <a className="plain compare-cancel" href="#home">취소하고 홈으로</a>
            </div>
          </section>
        </>
      )}
    </main>
  )
}
