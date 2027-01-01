import { validNutrientNumber } from './nutrientFact.js'

export const QUALITY_NUTRIENTS = [
  { key: 'proteinG', label: '단백질', unit: 'g' },
  { key: 'caffeineMg', label: '카페인', unit: 'mg' },
  { key: 'sugarG', label: '총당류', unit: 'g' },
]

export const QUALITY_LABELS = {
  official: '공식·라벨·공공 자료',
  user: '사용자 입력',
  estimated: '추정·예시',
  unverified: '출처 미확인·2차 자료',
  notDetected: '불검출',
  lessThan: '미만 표시',
  missing: '미입력',
}

// 기록 당시 성분별 출처를 우선한다. 옛 기록에 출처가 없으면 공식으로 추정하지 않는다.
export function nutrientQuality(entry, key) {
  const fact = entry?.nutrientFacts?.[key]
  if (fact?.kind === 'notDetected') return 'notDetected'
  if (fact?.kind === 'lessThan') return 'lessThan'
  if (fact?.kind === 'missing' || !validNutrientNumber(entry?.[key])) return 'missing'
  const level = entry?.nutrientSources?.[key]?.reliability ?? entry?.source?.reliability
  if (['official', 'label', 'public'].includes(level)) return 'official'
  if (level === 'user') return 'user'
  if (level === 'estimated' || entry?.sample) return 'estimated'
  return 'unverified'
}

// 숫자로 기록된 값은 유지하되, 불검출·미만·미입력은 정확한 0으로 분류하지 않는다.
export function summarizeQuality(entries) {
  const result = {}
  for (const { key } of QUALITY_NUTRIENTS) {
    const groups = Object.fromEntries(Object.keys(QUALITY_LABELS).map((kind) => [kind, { count: 0, amount: 0 }]))
    for (const entry of entries) {
      const kind = nutrientQuality(entry, key)
      groups[kind].count++
      if (['official', 'user', 'estimated', 'unverified'].includes(kind)) groups[kind].amount += entry[key]
    }
    result[key] = groups
  }
  return result
}

// 합계 옆에 붙이는 짧은 안내. 무엇이 들어갔고 무엇이 빠졌는지만 말하고, 자세한 구성은 펼쳐서 본다.
export function qualityNotice(quality) {
  const has = (...kinds) => QUALITY_NUTRIENTS.some(({ key }) => kinds.some((kind) => quality?.[key]?.[kind]?.count > 0))
  const notes = []
  if (has('estimated')) notes.push('예시·추정 값이 포함된 합계예요.')
  if (has('unverified')) notes.push('출처를 확인하지 못한 값이 포함돼 있어요.')
  if (has('notDetected', 'lessThan', 'missing')) notes.push('정확한 숫자가 없는 성분은 합계에서 빠졌어요.')
  return notes.join(' ')
}

export function incompleteQuality(groups) {
  if (!groups) return false
  return ['estimated', 'unverified', 'notDetected', 'lessThan', 'missing'].some((kind) => groups[kind].count > 0)
}
