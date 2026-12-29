export const RELIABILITY_TEXT = {
  official: '공식 표기',
  label: '제품 라벨',
  public: '공공 자료',
  secondary: '2차 자료',
  estimated: '추정',
  user: '사용자 입력',
  unverified: '미확인',
}

// 화면에서는 공식 정보, 사용자 입력, 추정, 미확인으로 묶어 보여 준다.
export function reliabilityGroup(level) {
  if (level === 'official' || level === 'label' || level === 'public') return '공식 정보'
  if (level === 'user') return '사용자 입력'
  if (level === 'estimated') return '추정'
  return '미확인'
}

export function sourceText(source) {
  if (!source) return '미확인'
  const group = reliabilityGroup(source.reliability)
  const detail = RELIABILITY_TEXT[source.reliability] || source.reliability
  return `${group} · ${source.label || detail}${source.checkedAt ? ` · 확인일 ${source.checkedAt}` : ''}`
}

export function nutrientSourceText(drink, key) {
  const source = drink?.nutrientSources?.[key] || drink?.source
  const fact = drink?.nutrientFacts?.[key]
  if (!fact || fact.kind === 'missing') {
    if (drink?.[key] == null) return '미입력 · 미확인'
  }
  if (fact?.kind === 'lessThan') return `${sourceText(source)} · ${fact.labeledText}`
  if (fact?.kind === 'notDetected') return `${sourceText(source)} · 불검출`
  return sourceText(source)
}
