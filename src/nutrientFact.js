export const NUTRIENT_KINDS = ['exact', 'missing', 'notDetected', 'lessThan']

export function exactFact(value, unit, basisMl) {
  return { kind: 'exact', value, unit, basisMl, lessThan: null, labeledText: `${value}${unit}` }
}

export function missingFact(unit, basisMl) {
  return { kind: 'missing', value: null, unit, basisMl, lessThan: null, labeledText: '미입력' }
}

export function notDetectedFact(unit, basisMl) {
  return { kind: 'notDetected', value: 0, unit, basisMl, lessThan: null, labeledText: '불검출' }
}

export function lessThanFact(lessThan, unit, basisMl) {
  return { kind: 'lessThan', value: null, unit, basisMl, lessThan, labeledText: `${lessThan}${unit} 미만` }
}

export function factFromStored(value, stored, unit, basisMl) {
  if (stored?.kind && NUTRIENT_KINDS.includes(stored.kind)) {
    return {
      kind: stored.kind,
      value: stored.kind === 'exact' ? stored.value : stored.kind === 'notDetected' ? 0 : null,
      unit: stored.unit || unit,
      basisMl: stored.basisMl ?? basisMl ?? null,
      lessThan: stored.lessThan ?? null,
      labeledText: stored.labeledText || factText(stored, unit),
    }
  }
  if (value == null) return missingFact(unit, basisMl)
  if (value === 0) return exactFact(0, unit, basisMl)
  return exactFact(value, unit, basisMl)
}

// 계산에 쓸 수 있는 숫자만 돌려준다. 미만·미입력은 숫자로 바꾸지 않는다.
export function numericFromFact(fact) {
  if (!fact) return null
  if (fact.kind === 'exact') return fact.value
  if (fact.kind === 'notDetected') return 0
  return null
}

export function factText(fact, unit) {
  if (!fact || fact.kind === 'missing') return '미입력'
  if (fact.kind === 'notDetected') return '불검출'
  if (fact.kind === 'lessThan') return `${fact.lessThan}${unit || fact.unit} 미만`
  return `${fact.value}${unit || fact.unit}`
}

export function scaleFact(fact, portion) {
  if (!fact || fact.kind === 'missing') return fact
  if (!(portion >= 0) || portion === 1) return fact
  if (fact.kind === 'notDetected') return { ...fact, basisMl: fact.basisMl == null ? null : fact.basisMl * portion }
  if (fact.kind === 'lessThan') {
    const lessThan = Math.round(fact.lessThan * portion * 10) / 10
    return { ...fact, lessThan, basisMl: fact.basisMl == null ? null : fact.basisMl * portion, labeledText: `${lessThan}${fact.unit} 미만` }
  }
  const value = Math.round(fact.value * portion * 10) / 10
  return { ...fact, value, basisMl: fact.basisMl == null ? null : fact.basisMl * portion, labeledText: `${value}${fact.unit}` }
}

export function convertFact(fact, fromMl, toMl) {
  if (!fact || !(fromMl > 0) || !(toMl > 0) || fromMl === toMl) return fact
  return scaleFact({ ...fact, basisMl: fromMl }, toMl / fromMl)
}
