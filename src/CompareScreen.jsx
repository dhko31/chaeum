import { useMemo, useState } from 'react'
import { intakeAmountText } from './amountText.js'
import { compareByVolume, compareDrinkChoices, intakeFromDrink, parsePositiveMl, portionFromMl, remainingIntake } from './chaeum_core.js'
import { factText, scaleFact } from './nutrientFact.js'
import { nutrientSourceText, sourceText } from './reliability.js'

const PORTIONS = [
  { value: 0.5, label: '반 잔' },
  { value: 1, label: '한 잔' },
  { value: 2, label: '두 잔' },
]

const BASES = [
  { id: 'intake', label: '실제 섭취량 기준' },
  { id: 'labeled', label: '제품 표시 제공량 기준' },
  { id: 'volume', label: '동일 용량 기준' },
]

function nutrientText(drink, key, unit, portion, fallback) {
  const fact = drink?.nutrientFacts?.[key]
  if (fact) return factText(scaleFact(fact, portion), unit)
  return fallback == null ? '미입력' : `${fallback}${unit}`
}

function deltaText(item, unit, leftFact, rightFact) {
  if (!item.comparable) {
    if (leftFact?.kind === 'lessThan' || rightFact?.kind === 'lessThan') return '비교 불가 · 미만 표시'
    if (leftFact?.kind === 'notDetected' || rightFact?.kind === 'notDetected' || item.notDetected) return '비교 불가 · 불검출'
    return '비교 불가 · 미입력'
  }
  if (item.notDetected) return '같음 · 불검출'
  if (item.delta === 0) return '같음'
  return `${item.delta > 0 ? '+' : ''}${item.delta}${unit}`
}

function choiceLabel(drink, portion, side) {
  const intake = intakeFromDrink(drink, portion)
  const amount = intake.drankMl == null ? `${portion}잔` : `${intake.drankMl}mL`
  return `${side} · ${drink.name} · ${amount}`
}

function PortionPicker({ drink, portion, onPortion, label, locked }) {
  const [custom, setCustom] = useState('')
  const [mlNote, setMlNote] = useState('')
  const intake = drink ? intakeFromDrink(drink, portion) : null

  function applyCustomMl() {
    if (!(drink.servingMl > 0)) {
      setMlNote('용량이 확인되지 않아 mL로 환산할 수 없습니다. 잔 비율로만 비교합니다.')
      return
    }
    const next = portionFromMl(drink.servingMl, parsePositiveMl(custom))
    if (next != null && next > 0) {
      setMlNote('')
      onPortion(next)
    } else {
      setMlNote('마실 양을 1mL 이상 숫자로 적어 주세요.')
    }
  }

  if (!drink) return null
  return (
    <div className="compare-side">
      <h2>{label}</h2>
      <p className="note">{intakeAmountText(drink, portion)}{drink.sample && ' · 예시'}</p>
      {drink.servingMl ? (
        <p className="note">한 잔 기준 {drink.servingMl}mL · 지금 선택 {intake.drankMl}mL</p>
      ) : (
        <p className="note">용량이 없어 잔 비율로만 비교합니다.</p>
      )}
      {drink.volumeMl && <p className="note">총내용량 {drink.volumeMl}mL{drink.nutritionBasisMl ? ` · 영양성분 기준 ${drink.nutritionBasisMl}mL` : ''}</p>}
      <p className="note">비교 근거 · {sourceText(drink.source)}</p>
      <p className="note">단백질 {nutrientSourceText(drink, 'proteinG')}</p>
      <p className="note">카페인 {nutrientSourceText(drink, 'caffeineMg')}</p>
      <p className="note">총당류 {nutrientSourceText(drink, 'sugarG')}</p>
      {!locked && (
        <>
          <div className="portions" role="group" aria-label={`${label} 섭취량`}>
            {PORTIONS.map((item) => (
              <button key={item.value} type="button"
                className={portion === item.value ? 'portion active' : 'portion'}
                aria-pressed={portion === item.value}
                onClick={() => onPortion(item.value)}>
                {item.label}
              </button>
            ))}
          </div>
          <label className="custom-ml">실제 마실 양 (mL)
            <span>
              <input value={custom} onChange={(e) => setCustom(e.target.value)} inputMode="decimal"
                placeholder={drink.servingMl ? `예: ${drink.servingMl / 2}` : '용량 미확인'} />
              <button type="button" className="plain" onClick={applyCustomMl}>적용</button>
            </span>
          </label>
          {mlNote && <p className="alert">{mlNote}</p>}
        </>
      )}
    </div>
  )
}

export default function CompareScreen({ drinks, entries, profile, onRecord }) {
  const [leftId, setLeftId] = useState(drinks[0]?.id ?? '')
  const [rightId, setRightId] = useState(drinks[1]?.id ?? drinks[0]?.id ?? '')
  const [leftPortion, setLeftPortion] = useState(1)
  const [rightPortion, setRightPortion] = useState(1)
  const [basis, setBasis] = useState('intake')
  const [volumeMl, setVolumeMl] = useState('100')

  const left = drinks.find((d) => d.id === leftId) || null
  const right = drinks.find((d) => d.id === rightId) || null
  const volume = parsePositiveMl(volumeMl)
  const volumeCompare = basis === 'volume' && left && right ? compareByVolume(left, right, volume) : null
  const effectiveLeft = basis === 'labeled' ? 1 : basis === 'volume' ? volumeCompare?.leftPortion : leftPortion
  const effectiveRight = basis === 'labeled' ? 1 : basis === 'volume' ? volumeCompare?.rightPortion : rightPortion
  const result = useMemo(() => {
    if (!left || !right || effectiveLeft == null || effectiveRight == null) return null
    return compareDrinkChoices(entries, left, right, effectiveLeft, effectiveRight, profile)
  }, [entries, left, right, effectiveLeft, effectiveRight, profile])

  const leftRemain = result ? remainingIntake(result.leftExpected, profile) : null
  const rightRemain = result ? remainingIntake(result.rightExpected, profile) : null
  const leftTitle = left && effectiveLeft != null ? choiceLabel(left, effectiveLeft, '첫 번째') : ''
  const rightTitle = right && effectiveRight != null ? choiceLabel(right, effectiveRight, '두 번째') : ''
  const basisLabel = BASES.find((item) => item.id === basis)?.label
  const locked = basis !== 'intake'

  return (
    <main className="app">
      <header>
        <a className="back" href="#home">‹ 홈으로</a>
        <h1>음료 비교</h1>
      </header>

      <section className="card">
        <p className="note">내 음료를 고르고 비교 기준을 정합니다. 실제 섭취량, 제품 표시 제공량, 동일 용량을 구분해서 보여 줍니다. 기록하기 전에는 오늘 기록이 바뀌지 않습니다.</p>
        {drinks.length === 0 && <p className="alert">비교하려면 내 음료가 필요해요.</p>}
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
        <div className="catalog-filters" role="group" aria-label="비교 기준">
          {BASES.map((item) => (
            <button key={item.id} type="button"
              className={basis === item.id ? 'portion active' : 'portion'}
              aria-pressed={basis === item.id}
              onClick={() => setBasis(item.id)}>
              {item.label}
            </button>
          ))}
        </div>
        {basis === 'volume' && (
          <label className="compare-select">동일 용량 (mL)
            <input value={volumeMl} onChange={(e) => setVolumeMl(e.target.value)} inputMode="decimal" placeholder="예: 100" />
          </label>
        )}
        <p className="note">지금 비교 기준 · {basisLabel}{basis === 'volume' && volume != null ? ` · ${volume}mL` : ''}</p>
      </section>

      {basis === 'volume' && volume == null && (
        <p className="alert">동일 용량은 1mL 이상 숫자로 적어 주세요. 빈칸은 0mL로 보지 않습니다.</p>
      )}
      {basis === 'volume' && left && right && volume != null && volumeCompare && !volumeCompare.comparable && (
        <p className="alert">용량이 확인되지 않은 음료는 동일 용량으로 비교하지 않습니다.</p>
      )}

      {result && (
        <>
          <section className="card">
            <div className="compare-grid">
              <PortionPicker key={`left-${left.id}-${basis}`} drink={left} portion={effectiveLeft} onPortion={setLeftPortion} label="첫 번째" locked={locked} />
              <PortionPicker key={`right-${right.id}-${basis}`} drink={right} portion={effectiveRight} onPortion={setRightPortion} label="두 번째" locked={locked} />
            </div>
          </section>

          <section className="card">
            <h2>같은 기준의 차이</h2>
            <p className="note">{basisLabel}으로 비교합니다. 두 번째에서 첫 번째를 뺀 차이입니다. 미확인 성분은 임의로 계산하지 않습니다.</p>
            <table className="compare-table">
              <thead>
                <tr>
                  <th>항목</th>
                  <th>{leftTitle}</th>
                  <th>{rightTitle}</th>
                  <th>차이</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th>실제 섭취량</th>
                  <td>{result.nutrients.left.drankMl == null ? '용량 미입력' : `${Math.round(result.nutrients.left.drankMl * 10) / 10}mL`}</td>
                  <td>{result.nutrients.right.drankMl == null ? '용량 미입력' : `${Math.round(result.nutrients.right.drankMl * 10) / 10}mL`}</td>
                  <td>{result.nutrients.left.drankMl == null || result.nutrients.right.drankMl == null
                    ? '비교 불가'
                    : `${Math.round((result.nutrients.right.drankMl - result.nutrients.left.drankMl) * 10) / 10}mL`}</td>
                </tr>
                <tr>
                  <th>단백질</th>
                  <td>{nutrientText(left, 'proteinG', 'g', effectiveLeft, result.nutrients.left.proteinG)}</td>
                  <td>{nutrientText(right, 'proteinG', 'g', effectiveRight, result.nutrients.right.proteinG)}</td>
                  <td>{deltaText(result.nutrients.protein, 'g', left.nutrientFacts?.proteinG, right.nutrientFacts?.proteinG)}</td>
                </tr>
                <tr>
                  <th>카페인</th>
                  <td>{nutrientText(left, 'caffeineMg', 'mg', effectiveLeft, result.nutrients.left.caffeineMg)}</td>
                  <td>{nutrientText(right, 'caffeineMg', 'mg', effectiveRight, result.nutrients.right.caffeineMg)}</td>
                  <td>{deltaText(result.nutrients.caffeine, 'mg', left.nutrientFacts?.caffeineMg, right.nutrientFacts?.caffeineMg)}</td>
                </tr>
                <tr>
                  <th>총당류</th>
                  <td>{nutrientText(left, 'sugarG', 'g', effectiveLeft, result.nutrients.left.sugarG)}</td>
                  <td>{nutrientText(right, 'sugarG', 'g', effectiveRight, result.nutrients.right.sugarG)}</td>
                  <td>{deltaText(result.nutrients.sugar, 'g', left.nutrientFacts?.sugarG, right.nutrientFacts?.sugarG)}</td>
                </tr>
              </tbody>
            </table>
            {(!result.nutrients.protein.comparable || !result.nutrients.caffeine.comparable || !result.nutrients.sugar.comparable) && (
              <p className="alert">미입력·미만 표시 항목은 숫자로 바꾸지 않고 차이를 계산하지 않습니다.</p>
            )}
          </section>

          <section className="card">
            <h2>마신 뒤 예상되는 오늘 기록</h2>
            <p className="note">지금 기록 {result.current.proteinG}g · {result.current.caffeineMg}mg · 총당류 {result.current.sugarG}g</p>
            <dl className="compare">
              <div>
                <dt>{leftTitle} 후 단백질</dt>
                <dd>{result.current.proteinG}g → {result.leftExpected.proteinG}g</dd>
              </div>
              <div>
                <dt>{leftTitle} 후 카페인</dt>
                <dd>{result.current.caffeineMg}mg → {result.leftExpected.caffeineMg}mg</dd>
              </div>
              <div>
                <dt>{leftTitle} 후 총당류</dt>
                <dd>{result.current.sugarG}g → {result.leftExpected.sugarG}g</dd>
              </div>
              <div>
                <dt>{rightTitle} 후 단백질</dt>
                <dd>{result.current.proteinG}g → {result.rightExpected.proteinG}g</dd>
              </div>
              <div>
                <dt>{rightTitle} 후 카페인</dt>
                <dd>{result.current.caffeineMg}mg → {result.rightExpected.caffeineMg}mg</dd>
              </div>
              <div>
                <dt>{rightTitle} 후 총당류</dt>
                <dd>{result.current.sugarG}g → {result.rightExpected.sugarG}g</dd>
              </div>
            </dl>
            <p className={result.leftExpected.overLimit ? 'note over-text' : 'note'}>
              {leftTitle}: {leftRemain.caffeineComplete
                ? `확인된 카페인 합계 기준으로 권고량까지 ${leftRemain.caffeineRoomMg}mg`
                : '미확인 카페인이 있어 남은 권고량을 정확히 계산할 수 없습니다'}
              {leftRemain.proteinToGoalG != null ? ` · 단백질 목표까지 ${leftRemain.proteinToGoalG}g` : ''}
            </p>
            <p className={result.rightExpected.overLimit ? 'note over-text' : 'note'}>
              {rightTitle}: {rightRemain.caffeineComplete
                ? `확인된 카페인 합계 기준으로 권고량까지 ${rightRemain.caffeineRoomMg}mg`
                : '미확인 카페인이 있어 남은 권고량을 정확히 계산할 수 없습니다'}
              {rightRemain.proteinToGoalG != null ? ` · 단백질 목표까지 ${rightRemain.proteinToGoalG}g` : ''}
            </p>
            {result.leftExpected.proteinMissingCount > result.current.proteinMissingCount && left.nutrientFacts?.proteinG?.kind !== 'lessThan' && (
              <p className="alert">{left.name}의 단백질이 미입력이라 예상 합계에 더하지 않아요.</p>
            )}
            {result.rightExpected.proteinMissingCount > result.current.proteinMissingCount && right.nutrientFacts?.proteinG?.kind !== 'lessThan' && (
              <p className="alert">{right.name}의 단백질이 미입력이라 예상 합계에 더하지 않아요.</p>
            )}
            {left.nutrientFacts?.proteinG?.kind === 'lessThan' && (
              <p className="alert">{left.name}의 단백질은 {left.nutrientFacts.proteinG.labeledText}이라 정확한 숫자가 아니어서 예상 합계에 더하지 않아요.</p>
            )}
            {right.nutrientFacts?.proteinG?.kind === 'lessThan' && (
              <p className="alert">{right.name}의 단백질은 {right.nutrientFacts.proteinG.labeledText}이라 정확한 숫자가 아니어서 예상 합계에 더하지 않아요.</p>
            )}
            {result.leftExpected.caffeineMissingCount > result.current.caffeineMissingCount && left.nutrientFacts?.caffeineMg?.kind !== 'lessThan' && (
              <p className="alert">{left.name}의 카페인이 미입력이라 예상 합계에 더하지 않아요.</p>
            )}
            {result.rightExpected.caffeineMissingCount > result.current.caffeineMissingCount && right.nutrientFacts?.caffeineMg?.kind !== 'lessThan' && (
              <p className="alert">{right.name}의 카페인이 미입력이라 예상 합계에 더하지 않아요.</p>
            )}
            {left.nutrientFacts?.caffeineMg?.kind === 'lessThan' && (
              <p className="alert">{left.name}의 카페인은 {left.nutrientFacts.caffeineMg.labeledText}이라 정확한 숫자가 아니어서 예상 합계에 더하지 않아요.</p>
            )}
            {right.nutrientFacts?.caffeineMg?.kind === 'lessThan' && (
              <p className="alert">{right.name}의 카페인은 {right.nutrientFacts.caffeineMg.labeledText}이라 정확한 숫자가 아니어서 예상 합계에 더하지 않아요.</p>
            )}
            {result.leftExpected.sugarMissingCount > result.current.sugarMissingCount && left.nutrientFacts?.sugarG?.kind !== 'lessThan' && (
              <p className="alert">{left.name}의 당류가 미입력이라 예상 합계에 더하지 않아요.</p>
            )}
            {result.rightExpected.sugarMissingCount > result.current.sugarMissingCount && right.nutrientFacts?.sugarG?.kind !== 'lessThan' && (
              <p className="alert">{right.name}의 당류가 미입력이라 예상 합계에 더하지 않아요.</p>
            )}
            {left.nutrientFacts?.sugarG?.kind === 'lessThan' && (
              <p className="alert">{left.name}의 당류는 {left.nutrientFacts.sugarG.labeledText}이라 정확한 숫자가 아니어서 예상 합계에 더하지 않아요.</p>
            )}
            {right.nutrientFacts?.sugarG?.kind === 'lessThan' && (
              <p className="alert">{right.name}의 당류는 {right.nutrientFacts.sugarG.labeledText}이라 정확한 숫자가 아니어서 예상 합계에 더하지 않아요.</p>
            )}
            <p className="note">라벨에 적힌 당류는 총당류입니다. WHO 유리당 권고는 하루 에너지의 10% 미만이며, 50g은 2,000kcal를 가정한 예시입니다. 사람마다 기준이 달라 이 합계와 바로 비교하지 않아요.</p>
            <p className="note">차이와 예상 합계만 보여 줍니다. 어떤 음료를 마실지는 직접 정하면 됩니다.</p>
            <div className="compare-actions">
              <button type="button" className="primary" onClick={() => onRecord(left, effectiveLeft)}>{leftTitle} 기록하기</button>
              <button type="button" className="primary" onClick={() => onRecord(right, effectiveRight)}>{rightTitle} 기록하기</button>
              <a className="plain compare-cancel" href="#home">취소하고 홈으로</a>
            </div>
          </section>
        </>
      )}
    </main>
  )
}
