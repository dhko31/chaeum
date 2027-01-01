import { useMemo, useState } from 'react'
import { canScaleIntake, compareByVolume, compareDrinkChoices, formatCompareDelta, intakeFromDrink, parsePositiveMl, portionFromMl, remainingIntake, sharedScale } from './chaeum_core.js'
import { displayAmount, factText, scaleFact } from './nutrientFact.js'
import { sharedVolumeMaxMl } from './containerViz.js'
import { limitName } from './profile.js'
import { CompareBars, ExpectedStack, NutrientChips, ProductDetails, QualityDisclosure } from './NutrientViz.jsx'
import DrinkVessel from './DrinkVessel.jsx'
import IntakeSlider from './IntakeSlider.jsx'
import { PRODUCT_CATALOG } from './productCatalog.js'
import { buildCompareOptions, initialCompareOptions } from './compareCatalog.js'

const EXPECTED_ROWS = [
  { key: 'proteinG', label: '단백질', unit: 'g', kind: 'protein' },
  { key: 'caffeineMg', label: '카페인', unit: 'mg', kind: 'caffeine' },
  { key: 'sugarG', label: '총당류', unit: 'g', kind: 'sugar' },
]

const PORTIONS = [
  { value: 0.5, label: '반 잔' },
  { value: 1, label: '한 잔' },
  { value: 2, label: '두 잔' },
]

const BASES = [
  { id: 'intake', label: '실제 섭취량' },
  { id: 'labeled', label: '표시 제공량' },
  { id: 'volume', label: '동일 용량' },
]

function nutrientText(drink, key, unit, portion, fallback) {
  const fact = drink?.nutrientFacts?.[key]
  if (fact) return factText(scaleFact(fact, portion), unit)
  return fallback == null ? '미입력' : `${displayAmount(fallback)}${unit}`
}

function deltaText(item, unit, leftFact, rightFact) {
  if (!item.comparable) {
    if (leftFact?.kind === 'lessThan' || rightFact?.kind === 'lessThan') return '비교 불가 · 미만 표시'
    if (leftFact?.kind === 'notDetected' || rightFact?.kind === 'notDetected' || item.notDetected) return '비교 불가 · 불검출'
    return '비교 불가 · 미입력'
  }
  return formatCompareDelta(item, unit)
}

function choiceLabel(drink, portion, side) {
  const intake = intakeFromDrink(drink, portion)
  const amount = intake.drankMl == null ? `${portion}잔` : `${displayAmount(intake.drankMl)}mL`
  return `${side} · ${drink.name} · ${amount}`
}

function intakeLabel(intake, portion) {
  return intake.drankMl == null ? `${displayAmount(portion)}잔 · 용량 미확인` : `${displayAmount(intake.drankMl)}mL`
}

function PortionPicker({ drink, portion, onPortion, label, locked, group }) {
  const [custom, setCustom] = useState('')
  const [mlNote, setMlNote] = useState('')
  const intake = drink ? intakeFromDrink(drink, portion) : null

  function applyCustomMl() {
    if (!(drink.servingMl > 0)) {
      setMlNote('용량이 확인되지 않아 mL로 환산할 수 없습니다. 잔 비율로만 비교합니다.')
      return
    }
    const next = portionFromMl(drink.servingMl, parsePositiveMl(custom))
    if (next != null && canScaleIntake(drink, next)) {
      setMlNote('')
      onPortion(next)
    } else {
      setMlNote('0보다 큰 계산 가능한 용량을 적어 주세요.')
    }
  }

  if (!drink) return null
  return (
    <div className="compare-side">
      <h2>{label}</h2>
      <strong>{drink.name}{drink.sample && ' · 예시'}</strong>
      <p className="note">{group === 'catalog' ? '공식 카탈로그 원본' : '내 음료에 저장한 값'}</p>
      <DrinkVessel drink={drink} drankMl={intake.drankMl} portion={portion} size="sm" />
      <NutrientChips drink={drink} portion={portion} compact />
      {drink.servingMl ? (
        <p className="note">한 잔 {drink.servingMl}mL · 선택 {intake.drankMl}mL</p>
      ) : (
        <p className="note">용량이 없어 잔 비율로만 비교합니다.</p>
      )}
      <ProductDetails drink={drink} />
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
          <IntakeSlider drink={drink} portion={portion} onPortion={onPortion} label={`${label} 용량 슬라이더`} />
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

export default function CompareScreen({ drinks, entries, profile, onRecord, seed }) {
  const options = useMemo(() => buildCompareOptions(drinks, PRODUCT_CATALOG), [drinks])
  const initial = initialCompareOptions(options, seed ?? {})
  const [leftId, setLeftId] = useState(initial.left)
  const [rightId, setRightId] = useState(initial.right)
  const [leftPortion, setLeftPortion] = useState(1)
  const [rightPortion, setRightPortion] = useState(1)
  const [basis, setBasis] = useState('intake')
  const [volumeMl, setVolumeMl] = useState('100')

  const leftOption = options.find((option) => option.value === leftId) ?? null
  const rightOption = options.find((option) => option.value === rightId) ?? null
  const left = leftOption?.drink ?? null
  const right = rightOption?.drink ?? null
  const volume = parsePositiveMl(volumeMl)
  const volumeMaxMl = left && right ? sharedVolumeMaxMl(left, right) : null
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
  const sameName = left?.name === right?.name
  const leftDisplay = sameName && left ? `첫 번째 · ${left.name}${leftOption.group === 'catalog' ? ' (카탈로그)' : ' (내 음료)'}` : left?.name
  const rightDisplay = sameName && right ? `두 번째 · ${right.name}${rightOption.group === 'catalog' ? ' (카탈로그)' : ' (내 음료)'}` : right?.name

  return (
    <main className="app">
      <header>
        <a className="back" href="#home">‹ 홈으로</a>
        <h1>음료 비교</h1>
      </header>

      <section className="card">
        <p className="note">두 음료를 고르면 바로 아래에 차이가 나와요. <a href="#catalog">제품 검색에서 고르기</a></p>
        <label className="compare-select">첫 번째 음료
          <select value={leftId} onChange={(e) => { setLeftId(e.target.value); setLeftPortion(1) }}>
            {['mine', 'catalog'].map((group) => (
              <optgroup key={group} label={group === 'mine' ? '내 음료' : '공식 카탈로그'}>
                {options.filter((option) => option.group === group).map(({ value, drink }) => (
                  <option key={value} value={value}>{drink.name}{drink.sample ? ' · 예시' : ''}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <label className="compare-select">두 번째 음료
          <select value={rightId} onChange={(e) => { setRightId(e.target.value); setRightPortion(1) }}>
            <option value="">두 번째 음료 고르기</option>
            {['mine', 'catalog'].map((group) => (
              <optgroup key={group} label={group === 'mine' ? '내 음료' : '공식 카탈로그'}>
                {options.filter((option) => option.group === group).map(({ value, drink }) => (
                  <option key={value} value={value}>{drink.name}{drink.sample ? ' · 예시' : ''}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <div className="basis-switch" role="group" aria-label="비교 기준">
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
          <>
            <label className="compare-select">동일 용량 (mL)
              <input value={volumeMl} onChange={(e) => setVolumeMl(e.target.value)} inputMode="decimal" placeholder="예: 100" />
            </label>
            {volumeMaxMl != null && volume != null && (
              <IntakeSlider
                label="동일 용량 슬라이더"
                maxMl={volumeMaxMl}
                valueMl={volume}
                onMl={(next) => setVolumeMl(String(next))}
              />
            )}
          </>
        )}
      </section>

      {basis === 'volume' && volume == null && (
        <p className="alert">동일 용량은 0보다 큰 계산 가능한 숫자로 적어 주세요. 빈칸은 0mL로 보지 않습니다.</p>
      )}
      {basis === 'volume' && left && right && volume != null && volumeCompare && !volumeCompare.comparable && (
        <p className="alert">용량이 확인되지 않았거나 환산값이 계산 범위를 넘는 음료는 동일 용량으로 비교하지 않습니다.</p>
      )}

      {left && !right && <p className="note" role="status">두 번째 음료를 골라 비교를 시작하세요.</p>}
      {result && (
        <>
          <section className="card">
            <h2>같은 기준의 차이</h2>
            <div className="compare-legend">
              <p><span>첫 번째</span> <strong>{leftDisplay}</strong> <small>{intakeLabel(result.nutrients.left, effectiveLeft)}</small></p>
              <p><span>두 번째</span> <strong>{rightDisplay}</strong> <small>{intakeLabel(result.nutrients.right, effectiveRight)}</small></p>
            </div>
            <CompareBars label="단백질" unit="g" kind="protein" leftName="첫 번째" rightName="두 번째"
              leftFact={left.nutrientFacts?.proteinG} rightFact={right.nutrientFacts?.proteinG}
              leftValue={result.nutrients.left.proteinG} rightValue={result.nutrients.right.proteinG}
              leftText={nutrientText(left, 'proteinG', 'g', effectiveLeft, result.nutrients.left.proteinG)}
              rightText={nutrientText(right, 'proteinG', 'g', effectiveRight, result.nutrients.right.proteinG)}
              deltaText={deltaText(result.nutrients.protein, 'g', left.nutrientFacts?.proteinG, right.nutrientFacts?.proteinG)} />
            <CompareBars label="카페인" unit="mg" kind="caffeine" leftName="첫 번째" rightName="두 번째"
              leftFact={left.nutrientFacts?.caffeineMg} rightFact={right.nutrientFacts?.caffeineMg}
              leftValue={result.nutrients.left.caffeineMg} rightValue={result.nutrients.right.caffeineMg}
              leftText={nutrientText(left, 'caffeineMg', 'mg', effectiveLeft, result.nutrients.left.caffeineMg)}
              rightText={nutrientText(right, 'caffeineMg', 'mg', effectiveRight, result.nutrients.right.caffeineMg)}
              deltaText={deltaText(result.nutrients.caffeine, 'mg', left.nutrientFacts?.caffeineMg, right.nutrientFacts?.caffeineMg)} />
            <CompareBars label="총당류" unit="g" kind="sugar" leftName="첫 번째" rightName="두 번째"
              leftFact={left.nutrientFacts?.sugarG} rightFact={right.nutrientFacts?.sugarG}
              leftValue={result.nutrients.left.sugarG} rightValue={result.nutrients.right.sugarG}
              leftText={nutrientText(left, 'sugarG', 'g', effectiveLeft, result.nutrients.left.sugarG)}
              rightText={nutrientText(right, 'sugarG', 'g', effectiveRight, result.nutrients.right.sugarG)}
              deltaText={deltaText(result.nutrients.sugar, 'g', left.nutrientFacts?.sugarG, right.nutrientFacts?.sugarG)} />
            {(!result.nutrients.protein.comparable || !result.nutrients.caffeine.comparable || !result.nutrients.sugar.comparable) && (
              <p className="alert">미입력·불검출·미만 표시 항목은 숫자로 바꾸지 않고 차이를 계산하지 않습니다.</p>
            )}
            <p className="note">{basisLabel} 기준이에요. 차이는 두 번째에서 첫 번째를 뺀 값이에요.</p>
          </section>

          <section className="card">
            <h2>{locked ? '두 음료 자세히' : '마실 양 바꾸기'}</h2>
            <div className="compare-grid">
              <PortionPicker key={`left-${leftId}-${basis}`} drink={left} group={leftOption.group} portion={effectiveLeft} onPortion={setLeftPortion} label="첫 번째" locked={locked} />
              <PortionPicker key={`right-${rightId}-${basis}`} drink={right} group={rightOption.group} portion={effectiveRight} onPortion={setRightPortion} label="두 번째" locked={locked} />
            </div>
          </section>

          <section className="card">
            <h2>마신 뒤 예상되는 오늘 기록</h2>
            <p className="note">진한 막대는 지금 기록, 연한 막대는 추가 예상량입니다.</p>
            {(result.leftExpected.proteinMissingCount + result.leftExpected.caffeineMissingCount + result.leftExpected.sugarMissingCount
              + result.rightExpected.proteinMissingCount + result.rightExpected.caffeineMissingCount + result.rightExpected.sugarMissingCount) > 0 && (
              <p className="limit-mark">미확인·미만 표시는 예상 숫자 합계에서 제외합니다.</p>
            )}
            {EXPECTED_ROWS.map((row) => {
              // 같은 성분끼리 붙이고 같은 눈금을 써야 막대 길이로 두 음료를 비교할 수 있다.
              const limit = row.key === 'caffeineMg' ? result.current.caffeineLimitMg : undefined
              const goal = row.key === 'proteinG' ? profile.proteinGoalG : null
              const scale = sharedScale(result.leftExpected[row.key], result.rightExpected[row.key], limit, goal)
              return (
                <div key={row.key} className="expected-pair">
                  <ExpectedStack label={`${leftDisplay} 후 ${row.label}`} unit={row.unit} kind={row.kind} scale={scale} limit={limit}
                    current={result.current[row.key]} added={result.nutrients.left[row.key]} expected={result.leftExpected[row.key]} />
                  <ExpectedStack label={`${rightDisplay} 후 ${row.label}`} unit={row.unit} kind={row.kind} scale={scale} limit={limit}
                    current={result.current[row.key]} added={result.nutrients.right[row.key]} expected={result.rightExpected[row.key]} />
                  <p className="note">두 막대는 같은 눈금 · 끝이 {displayAmount(scale)}{row.unit}</p>
                </div>
              )
            })}
            <QualityDisclosure quality={result.leftExpected.quality} title="첫 번째 음료를 마신 뒤 출처 구성" />
            <QualityDisclosure quality={result.rightExpected.quality} title="두 번째 음료를 마신 뒤 출처 구성" />
            <p className={result.leftExpected.overLimit ? 'note over-text' : 'note'}>
              {leftTitle}: {leftRemain.caffeineComplete
                ? `기록 수치 기준으로 ${limitName(profile)}까지 ${leftRemain.caffeineRoomMg}mg`
                : '카페인 정보에 불확실한 값이 있어 남은 양을 확정할 수 없습니다'}
              {leftRemain.proteinToGoalG != null ? ` · 단백질 목표까지 ${leftRemain.proteinToGoalG}g` : ''}
            </p>
            <p className={result.rightExpected.overLimit ? 'note over-text' : 'note'}>
              {rightTitle}: {rightRemain.caffeineComplete
                ? `기록 수치 기준으로 ${limitName(profile)}까지 ${rightRemain.caffeineRoomMg}mg`
                : '카페인 정보에 불확실한 값이 있어 남은 양을 확정할 수 없습니다'}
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
            <p className="note">카탈로그 원본은 내 음료에서 수정한 값과 구분합니다. 기록하기 전에는 오늘 기록이나 내 음료 목록이 바뀌지 않습니다.</p>
            <p className="note">차이와 예상 합계만 보여 줍니다. 어떤 음료를 마실지는 직접 정하면 됩니다.</p>
            {(leftOption.group === 'catalog' || rightOption.group === 'catalog') && <p className="note">카탈로그 음료를 기록하면 마신 기록만 추가되고, 내 음료에 자동 등록되지는 않습니다.</p>}
            <div className="compare-actions">
              <button type="button" className="primary" disabled={!canScaleIntake(left, effectiveLeft)} onClick={() => onRecord(left, effectiveLeft)}>{leftTitle} 기록하기</button>
              <button type="button" className="primary" disabled={!canScaleIntake(right, effectiveRight)} onClick={() => onRecord(right, effectiveRight)}>{rightTitle} 기록하기</button>
              <a className="plain compare-cancel" href="#home">취소하고 홈으로</a>
            </div>
          </section>
        </>
      )}
    </main>
  )
}
