import { useState } from 'react'
import { canScaleIntake, intakeFromDrink, parsePositiveMl, portionFromMl, remainingIntake, sharedScale } from './chaeum_core.js'
import { factText, scaleFact } from './nutrientFact.js'
import { limitName } from './profile.js'
import { ExpectedStack, NutrientChips, ProductDetails, QualityDisclosure } from './NutrientViz.jsx'
import DrinkVessel from './DrinkVessel.jsx'
import IntakeSlider from './IntakeSlider.jsx'

const PORTIONS = [
  { value: 0.5, label: '반 잔' },
  { value: 1, label: '한 잔' },
  { value: 2, label: '두 잔' },
]

function sugarText(drink, previewDrink, portion) {
  if (drink?.nutrientFacts?.sugarG) return factText(scaleFact(drink.nutrientFacts.sugarG, portion), 'g')
  return previewDrink.sugarG == null ? '미입력' : `${previewDrink.sugarG}g`
}

export default function PreviewSheet({
  drink, portion, current, expected, profile, onPortion, onCancel, onConfirm,
}) {
  const previewDrink = intakeFromDrink(drink, portion)
  const remain = remainingIntake(expected, profile)
  const [custom, setCustom] = useState('')
  const [mlNote, setMlNote] = useState('')
  const caffeineNote = expected.overLimit
    ? `이 양을 마시면 기록 수치 카페인 합계가 ${limitName(profile)} ${expected.caffeineLimitMg}mg을 넘습니다. 참고용 계산입니다.`
    : remain.caffeineComplete
      ? `기록 수치 카페인 합계 기준으로 ${limitName(profile)}까지 ${remain.caffeineRoomMg}mg 남아 있습니다.`
      : '추정·출처 미확인·불검출·미만·미입력 카페인이 있어 남은 양을 확정할 수 없습니다.'

  function applyCustomMl() {
    if (!(drink.servingMl > 0)) {
      setMlNote('용량이 확인되지 않아 mL로 환산할 수 없습니다. 잔 비율로만 계산합니다.')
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

  return (
    <div className="sheet-root">
      <button type="button" className="sheet-backdrop" aria-label="미리보기 닫기" onClick={onCancel} />
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="preview-title">
        <div className="sheet-handle" />
        <h2 id="preview-title">{drink.name} 미리보기</h2>
        <p className="note">
          {drink.kind === 'cafe'
            ? `${drink.temperature === 'ice' ? 'ICE' : drink.temperature === 'hot' ? 'HOT' : '온도 미확인'}${drink.sizeLabel ? ` · ${drink.sizeLabel}` : ''}${drink.cupCapacityMl != null ? ` · 컵용량 ${drink.cupCapacityMl}mL` : ''} · 표시 제공량 미확인 · 컵용량은 액체 용량으로 쓰지 않음`
            : (drink.servingMl ? `제공량 ${drink.servingMl}mL · 지금 선택 ${previewDrink.drankMl}mL` : '용량 미확인')}
          {drink.kind !== 'cafe' && drink.volumeMl ? ` · 총내용량 ${drink.volumeMl}mL` : ''}
          {drink.sample && ' · 예시'}
        </p>
        <DrinkVessel drink={drink} drankMl={previewDrink.drankMl} portion={portion} />
        <NutrientChips drink={drink} portion={portion} />
        <ProductDetails drink={drink} />

        <div className="portions" role="group" aria-label="섭취량">
          {PORTIONS.map((item) => (
            <button key={item.value} type="button"
              className={portion === item.value ? 'portion active' : 'portion'}
              aria-pressed={portion === item.value}
              onClick={() => onPortion(item.value)}>
              {item.label}
            </button>
          ))}
        </div>

        <IntakeSlider drink={drink} portion={portion} onPortion={onPortion} />

        <label className="custom-ml">실제 마신 양 (mL)
          <span>
            <input value={custom} onChange={(e) => setCustom(e.target.value)} inputMode="decimal"
              placeholder={drink.servingMl ? `예: ${drink.servingMl / 2}` : '용량 미확인'} />
            <button type="button" className="plain" onClick={applyCustomMl}>적용</button>
          </span>
        </label>
        {mlNote && <p className="alert">{mlNote}</p>}
        {!drink.servingMl && <p className="note">용량이 없어 잔 비율로만 계산합니다.</p>}

        <p className="note">진한 막대는 지금 기록, 연한 막대는 이 음료를 더했을 때의 추가량입니다.</p>
        <ExpectedStack label="단백질" unit="g" kind="protein"
          current={current.proteinG} added={previewDrink.proteinG} expected={expected.proteinG} scale={sharedScale(expected.proteinG, profile.proteinGoalG)}
          incomplete={expected.proteinMissingCount > 0} />
        <ExpectedStack label="카페인" unit="mg" kind="caffeine"
          current={current.caffeineMg} added={previewDrink.caffeineMg} expected={expected.caffeineMg}
          limit={expected.caffeineLimitMg} incomplete={expected.caffeineMissingCount > 0} />
        <ExpectedStack label="총당류" unit="g" kind="sugar"
          current={current.sugarG} added={previewDrink.sugarG} expected={expected.sugarG}
          incomplete={expected.sugarMissingCount > 0} />
        <QualityDisclosure quality={expected.quality} title="마신 뒤 예상 출처 구성" />
        <p className="note">이 음료 당류 {sugarText(drink, previewDrink, portion)}</p>

        <p className={expected.overLimit ? 'note over-text' : 'note'}>{caffeineNote}</p>
        {remain.proteinToGoalG != null && (
          <p className="note">단백질 목표까지 {remain.proteinToGoalG}g 남아 있습니다. 식사로 먹은 양은 빠져 있습니다.</p>
        )}
        {profile.proteinGoalG && !remain.proteinComplete && (
          <p className="alert">단백질 정보에 불확실한 값이 있어 목표까지 남은 양을 확정할 수 없습니다.</p>
        )}
        <p className="note">라벨에 적힌 당류는 총당류입니다. WHO 유리당 권고는 하루 에너지의 10% 미만이며, 50g은 2,000kcal를 가정한 예시입니다. 사람마다 기준이 달라 이 합계와 바로 비교하지 않아요.</p>
        <p className="note">예상 합계만 보여 줍니다. 마실지 여부는 직접 정하면 됩니다.</p>
        {expected.proteinMissingCount > current.proteinMissingCount && drink.nutrientFacts?.proteinG?.kind !== 'lessThan' && (
          <p className="alert">이 음료는 단백질이 미입력이라 예상 합계에 더하지 않아요.</p>
        )}
        {expected.caffeineMissingCount > current.caffeineMissingCount && drink.nutrientFacts?.caffeineMg?.kind !== 'lessThan' && (
          <p className="alert">이 음료는 카페인이 미입력이라 예상 합계에 더하지 않아요.</p>
        )}
        {expected.sugarMissingCount > current.sugarMissingCount && drink.nutrientFacts?.sugarG?.kind !== 'lessThan' && (
          <p className="alert">이 음료는 당류가 미입력이라 예상 합계에 더하지 않아요.</p>
        )}
        {drink.nutrientFacts?.sugarG?.kind === 'exact' && drink.sugarG === 0 && (
          <p className="note">이 음료의 당류는 0g으로 입력되어 있어요.</p>
        )}
        {drink.nutrientFacts?.proteinG?.kind === 'lessThan' && (
          <p className="alert">단백질은 {drink.nutrientFacts.proteinG.labeledText}이라 정확한 숫자가 아니어서 예상 합계에 더하지 않아요.</p>
        )}
        {drink.nutrientFacts?.caffeineMg?.kind === 'lessThan' && (
          <p className="alert">카페인은 {drink.nutrientFacts.caffeineMg.labeledText}이라 정확한 숫자가 아니어서 예상 합계에 더하지 않아요.</p>
        )}
        {drink.nutrientFacts?.sugarG?.kind === 'lessThan' && (
          <p className="alert">당류는 {drink.nutrientFacts.sugarG.labeledText}이라 정확한 숫자가 아니어서 예상 합계에 더하지 않아요.</p>
        )}
        {drink.nutrientFacts?.caffeineMg?.kind === 'notDetected' && (
          <p className="note">카페인은 공식 표시가 불검출입니다.</p>
        )}

        <div className="sheet-actions">
          <button type="button" className="plain" onClick={onCancel}>취소</button>
          {!canScaleIntake(drink, portion) && <p className="alert" role="alert">선택한 양이 계산 범위를 벗어났습니다. 다른 양을 선택해 주세요.</p>}
          <button type="button" className="primary" disabled={!canScaleIntake(drink, portion)} onClick={onConfirm}>기록하기</button>
        </div>
      </div>
    </div>
  )
}
