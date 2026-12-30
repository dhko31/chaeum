import { sharedScale } from './chaeum_core.js'
import { displayAmount, factText, scaleFact } from './nutrientFact.js'
import { conversionNotes, labeledAmountText } from './amountText.js'
import { nutrientSourceText, sourceText } from './reliability.js'
import { hasProvisionalQuality, QUALITY_LABELS, QUALITY_NUTRIENTS } from './dataQuality.js'

const NUTRIENTS = [
  { key: 'proteinG', label: '단백질', unit: 'g', kind: 'protein' },
  { key: 'caffeineMg', label: '카페인', unit: 'mg', kind: 'caffeine' },
  { key: 'sugarG', label: '총당류', unit: 'g', kind: 'sugar' },
]

function graphableFact(fact, value) {
  if (fact?.kind === 'missing' || fact?.kind === 'notDetected' || fact?.kind === 'lessThan') return false
  return value != null && Number.isFinite(Number(value))
}

function nutrientDisplay(drink, key, unit, portion = 1) {
  const fact = drink?.nutrientFacts?.[key]
  if (fact) return factText(scaleFact(fact, portion), unit)
  const value = drink?.[key]
  if (value == null) return '미입력'
  return `${displayAmount(portion === 1 ? value : value * portion)}${unit}`
}

function barWidth(value, scale) {
  if (!(scale > 0) || !Number.isFinite(value) || value <= 0) return 0
  return Math.min((value / scale) * 100, 100)
}

export function IncompleteMark({ children }) {
  return <p className="limit-mark">{children}</p>
}

export function NutrientChips({ drink, portion = 1, compact = false }) {
  return (
    <ul className={compact ? 'nutrient-chips compact' : 'nutrient-chips'}>
      {NUTRIENTS.map((item) => (
        <li key={item.key} className={`chip ${item.kind}`}>
          <span className="chip-label">{item.label}</span>
          <strong>{nutrientDisplay(drink, item.key, item.unit, portion)}</strong>
        </li>
      ))}
    </ul>
  )
}

export function ProteinGauge({ value, goal, ratio, incomplete, note }) {
  const radius = 58
  const length = Math.PI * radius
  const filled = goal != null && ratio != null ? Math.min(Math.max(ratio, 0), 1) : 0
  const label = goal != null
    ? `단백질 ${displayAmount(value)}g, 목표 ${goal}g`
    : `단백질 기록 수치 합계 ${displayAmount(value)}g, 개인 목표 없음`

  return (
    <div className="protein-gauge">
      <div className="row">
        <h2>단백질 · 채우기</h2>
        <span className="legend protein">단백질</span>
      </div>
      <svg className="semi-gauge" viewBox="0 0 160 100" role={goal != null ? 'progressbar' : 'img'}
        aria-label={label} aria-valuemin={goal != null ? 0 : undefined}
        aria-valuemax={goal != null ? 100 : undefined}
        aria-valuenow={goal != null ? Math.round(filled * 100) : undefined}>
        <path className={incomplete ? 'semi-track incomplete' : 'semi-track'}
          d="M22 88 A58 58 0 0 1 138 88" />
        {goal != null && (
          <path className="semi-fill protein" d="M22 88 A58 58 0 0 1 138 88"
            strokeDasharray={`${length * filled} ${length}`} />
        )}
        <text className="semi-value" x="80" y="72" textAnchor="middle">{displayAmount(value)}g</text>
        <text className="semi-sub" x="80" y="90" textAnchor="middle">
          {goal != null ? `목표 ${goal}g` : '기록 합계'}
        </text>
      </svg>
      {incomplete && <IncompleteMark>미확인·미만 표시는 숫자 합계에서 제외했습니다. 실제 전체 섭취량과는 다를 수 있습니다.</IncompleteMark>}
      <p className="note">{note}</p>
    </div>
  )
}

export function CaffeineGauge({ value, limit, ratio, overLimit, incomplete, note }) {
  const percent = Math.min(Math.max(ratio ?? 0, 0), 1) * 100
  return (
    <div className="caffeine-gauge">
      <div className="row">
        <h2>카페인 · 넘지 않기</h2>
        <span className="value">{displayAmount(value)}mg <small>/ 참고 {limit}mg</small></span>
      </div>
      <div className="h-gauge" role="progressbar" aria-label={`카페인 ${displayAmount(value)}mg, 참고 기준 ${limit}mg`}
        aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)}>
        <div className={`h-fill caffeine${incomplete ? ' incomplete' : ''}${overLimit ? ' over' : ''}`}
          style={{ width: `${percent}%` }} />
        <span className="h-limit" aria-hidden="true">참고 {limit}mg</span>
      </div>
      <div className="h-scale">
        <span>0mg</span>
        <span>현재 {displayAmount(value)}mg</span>
        <span>참고 {limit}mg</span>
      </div>
      {incomplete && <IncompleteMark>미확인·미만 표시는 숫자 합계에서 제외했습니다. 남은 양은 확정할 수 없습니다.</IncompleteMark>}
      <p className={overLimit ? 'note over-text' : 'note'}>{note}</p>
    </div>
  )
}

export function SugarTotal({ value, incomplete }) {
  return (
    <div className="sugar-total">
      <div className="row">
        <h2>음료로 마신 당류 · 총당류</h2>
        <span className="legend sugar">총당류</span>
      </div>
      <p className="sugar-amount">{displayAmount(value)}<small>g</small></p>
      {incomplete && <IncompleteMark>미확인·미만 표시는 숫자 합계에서 제외했습니다. 실제 전체 섭취량과는 다를 수 있습니다.</IncompleteMark>}
      <details className="details-fold">
        <summary>당류 기준 설명</summary>
        <p className="note">기록된 총당류 수치 합계입니다. 참고 상한으로 환산하지 않습니다.</p>
        <p className="note">라벨에 적힌 당류는 총당류입니다. WHO 유리당 권고는 하루 에너지의 10% 미만이며, 50g은 2,000kcal를 가정한 예시입니다. 사람마다 기준이 달라 이 합계와 바로 비교하지 않아요.</p>
      </details>
    </div>
  )
}

function TodayTile({ label, kind, value, unit, target, ratio, over }) {
  return (
    <div className={`today-tile ${kind}${over ? ' over' : ''}`}>
      <span className="chip-label">{label}</span>
      <strong>{displayAmount(value)}<small>{unit}</small></strong>
      {ratio != null && (
        <div className="today-track" aria-hidden="true">
          <div className={`today-fill ${kind}`} style={{ width: `${Math.min(Math.max(ratio, 0), 1) * 100}%` }} />
        </div>
      )}
      <small>{target}</small>
    </div>
  )
}

// 홈 맨 위 요약. 음료 버튼과 한 화면에 보여, 누르면 세 값이 바뀌는 것을 바로 확인할 수 있다.
export function TodaySummary({ summary, profile }) {
  return (
    <section className="today" aria-label="오늘 합계 요약">
      <TodayTile label="단백질" kind="protein" value={summary.proteinG} unit="g" ratio={summary.proteinRatio}
        target={profile.proteinGoalG == null ? <a href="#settings">목표 정하기</a> : `목표 ${profile.proteinGoalG}g`} />
      <TodayTile label="카페인" kind="caffeine" value={summary.caffeineMg} unit="mg" ratio={summary.caffeineRatio}
        over={summary.overLimit} target={summary.overLimit ? `기록값 ${summary.caffeineLimitMg}mg 초과` : `참고 ${summary.caffeineLimitMg}mg`} />
      <TodayTile label="총당류" kind="sugar" value={summary.sugarG} unit="g" target="음료 합계" />
    </section>
  )
}

// 출처의 품질은 수치 자체와 별개다. 추정도 기존 합계에 남겨 두고 그 몫을 분리해서 보여 준다.
export function QualityDisclosure({ quality, title = '영양성분별 출처 구성' }) {
  if (!quality || !QUALITY_NUTRIENTS.some(({ key }) =>
    Object.values(quality[key] || {}).some((group) => group.count > 0))) return null
  const provisional = hasProvisionalQuality(quality)
  const flags = ['estimated', 'unverified', 'notDetected', 'lessThan', 'missing']
    .filter((kind) => QUALITY_NUTRIENTS.some(({ key }) => quality[key][kind].count > 0))
    .map((kind) => QUALITY_LABELS[kind])
  return (
    <div className="quality-disclosure">
      {provisional && <p className="limit-mark">{flags.join(" · ")} 있음. 추정·출처 미확인 수치는 합계에 포함하고, 불검출·미만·미입력은 정확한 0으로 보지 않아요.</p>}
      <details className="details-fold">
        <summary>{title}</summary>
        <div className="details-body">
          {QUALITY_NUTRIENTS.map(({ key, label, unit }) => (
            <div className="quality-nutrient" key={key}>
              <strong>{label}</strong>
              <ul className="quality-groups">
                {Object.entries(quality[key]).filter(([, group]) => group.count > 0).map(([kind, group]) => (
                  <li key={kind}>
                    <span>{QUALITY_LABELS[kind]} · {group.count}건</span>
                    {['official', 'user', 'estimated', 'unverified'].includes(kind) && <strong>{displayAmount(group.amount)}{unit}</strong>}
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <p className="note">공식·라벨·공공 자료와 사용자 입력은 구분됩니다. 출처가 없는 옛 수치는 출처 미확인으로 표시합니다. 기록 당시 값을 기준으로 합니다.</p>
        </div>
      </details>
    </div>
  )
}

export function CompareBars({ label, unit, kind, leftName, rightName, leftFact, rightFact, leftValue, rightValue, leftText, rightText, deltaText }) {
  const leftOk = graphableFact(leftFact, leftValue)
  const rightOk = graphableFact(rightFact, rightValue)
  const scale = Math.max(leftOk ? leftValue : 0, rightOk ? rightValue : 0, 0)
  const showBars = leftOk && rightOk

  return (
    <div className={`compare-bars ${kind}`}>
      <div className="row">
        <h3>{label}</h3>
        <span className="note">{deltaText}</span>
      </div>
      {showBars ? (
        <div className="pair-bars">
          <div className="pair-row">
            <span>{leftName}</span>
            <div className="pair-track" aria-hidden="true">
              <div className={`pair-fill ${kind}`} style={{ width: `${barWidth(leftValue, scale || 1)}%` }} />
            </div>
            <strong>{leftText}</strong>
          </div>
          <div className="pair-row">
            <span>{rightName}</span>
            <div className="pair-track" aria-hidden="true">
              <div className={`pair-fill ${kind} alt`} style={{ width: `${barWidth(rightValue, scale || 1)}%` }} />
            </div>
            <strong>{rightText}</strong>
          </div>
          <p className="note">{scale > 0 ? `같은 눈금 · 최대 ${displayAmount(scale)}${unit}` : '같은 눈금 · 두 값 모두 0'}</p>
        </div>
      ) : (
        <div className="pair-text">
          <p><span>{leftName}</span> <strong>{leftText}</strong></p>
          <p><span>{rightName}</span> <strong>{rightText}</strong></p>
          <p className="note">미입력·불검출·미만 표시는 숫자 막대에 넣지 않습니다.</p>
        </div>
      )}
    </div>
  )
}

export function ExpectedStack({ label, unit, kind, current, added, expected, limit, incomplete, scale: givenScale }) {
  const currentOk = current != null && Number.isFinite(current)
  const addedOk = added != null && Number.isFinite(added)
  const expectedOk = expected != null && Number.isFinite(expected)
  const scale = givenScale ?? sharedScale(limit, expected, current)
  const currentWidth = currentOk ? barWidth(current, scale) : 0
  const addedWidth = addedOk ? barWidth(added, scale) : 0

  return (
    <div className={`expected-stack ${kind}`}>
      <div className="row">
        <h3>{label}</h3>
        <span className="value">
          {currentOk ? `${displayAmount(current)}${unit}` : '미확인'}
          {' → '}
          {expectedOk ? `${displayAmount(expected)}${unit}` : '미확인'}
        </span>
      </div>
      <div className="stack-track" aria-hidden="true">
        {currentOk && <div className={`stack-now ${kind}`} style={{ width: `${currentWidth}%` }} />}
        {addedOk && added > 0 && <div className={`stack-add ${kind}`} style={{ width: `${addedWidth}%` }} />}
      </div>
      <p className="note">
        지금 {currentOk ? `${displayAmount(current)}${unit}` : '기록 수치 없음'}
        {addedOk ? ` · 추가 ${displayAmount(added)}${unit}` : ' · 추가분 미확인·불검출·미만'}
        {limit != null ? ` · 참고 ${limit}${unit}` : ''}
      </p>
      {incomplete && <IncompleteMark>미확인·미만 표시는 합계에서 제외합니다.</IncompleteMark>}
    </div>
  )
}

export function ProductDetails({ drink, source }) {
  const notes = conversionNotes(drink)
  return (
    <details className="details-fold">
      <summary>출처, 확인일, 원본 표기 및 환산 근거</summary>
      <div className="details-body">
        {drink.kind === 'cafe' && (
          <p className="note">
            {drink.temperature === 'ice' ? 'ICE' : drink.temperature === 'hot' ? 'HOT' : '온도 미확인'}
            {drink.sizeLabel ? ` · ${drink.sizeLabel}` : ''}
            {drink.cupCapacityMl != null ? ` · 컵용량 ${drink.cupCapacityMl}mL` : ' · 컵용량 미확인'}
            {drink.servingMl != null ? ` · 표시 제공량 ${drink.servingMl}mL` : ' · 표시 제공량 미확인'}
            {drink.nutritionBasisLabel ? ` · 영양성분 기준 ${drink.nutritionBasisLabel}` : ''}
          </p>
        )}
        {drink.kind !== 'cafe' && drink.volumeMl != null && <p className="note">총내용량 {drink.volumeMl}mL{drink.servingMl ? ` · 제공량 ${drink.servingMl}mL` : ''}{drink.nutritionBasisMl ? ` · 영양성분 기준 ${drink.nutritionBasisMl}mL` : ''}</p>}
        {labeledAmountText(drink) && <p className="note">{labeledAmountText(drink)}</p>}
        {notes.map((note) => (
          <p key={note.key} className="note">{note.method} · {note.convertedText} · {note.sourceLabel} · 확인일 {note.checkedAt}</p>
        ))}
        <p className="note">출처 {sourceText(source || drink.source)}</p>
        {(source || drink.source)?.url && <p className="note">출처 URL {(source || drink.source).url}</p>}
        <p className="note">단백질 {nutrientSourceText(drink, 'proteinG')}{drink.nutrientSources?.proteinG?.url ? ` · ${drink.nutrientSources.proteinG.url}` : ''}</p>
        <p className="note">카페인 {nutrientSourceText(drink, 'caffeineMg')}{drink.nutrientSources?.caffeineMg?.url ? ` · ${drink.nutrientSources.caffeineMg.url}` : ''}</p>
        <p className="note">총당류 {nutrientSourceText(drink, 'sugarG')}{drink.nutrientSources?.sugarG?.url ? ` · ${drink.nutrientSources.sugarG.url}` : ''}</p>
      </div>
    </details>
  )
}
