import { portionFromMl } from './chaeum_core.js'
import { sliderMaxMl } from './containerViz.js'
import { displayAmount } from './nutrientFact.js'

export default function IntakeSlider({
  drink, portion, onPortion, label = '용량 슬라이더',
  maxMl: maxOverride, valueMl, onMl,
}) {
  const maxMl = maxOverride ?? sliderMaxMl(drink)
  if (maxMl == null) {
    return <p className="note">용량이 없어 슬라이더로 mL를 고르지 않습니다. 잔 비율로만 계산합니다.</p>
  }
  const drankMl = valueMl ?? (drink.servingMl * portion)
  const value = Math.min(Math.max(drankMl, 1), maxMl)

  return (
    <label className="volume-slider">
      {label}
      <input type="range" min="1" max={maxMl} step="1" value={value}
        aria-valuemin={1} aria-valuemax={maxMl} aria-valuenow={Math.round(value)}
        aria-label={`${label}, 지금 ${displayAmount(drankMl)}mL`}
        onChange={(e) => {
          const nextMl = Number(e.target.value)
          if (onMl) {
            onMl(nextMl)
            return
          }
          const next = portionFromMl(drink.servingMl, nextMl)
          if (next != null && next > 0) onPortion(next)
        }} />
      <span className="note">지금 {displayAmount(drankMl)}mL · 슬라이더 최대 {maxMl}mL{(drankMl > maxMl || drankMl < 1) && ' · 직접 입력값이 슬라이더 범위 밖입니다'}</span>
    </label>
  )
}
