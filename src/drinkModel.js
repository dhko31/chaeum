import { DRINK_CATEGORIES, RELIABILITY_LEVELS } from './chaeum_core.js'

const SAMPLE_SOURCE = {
  label: '화면 확인용 예시 값',
  url: null,
  checkedAt: null,
  reliability: 'estimated',
}

// 예전 저장 데이터에도 분류·용량·출처 칸을 채워 이후 비교에 쓸 수 있게 한다.
export function normalizeDrink(drink) {
  const category = DRINK_CATEGORIES.includes(drink.category) ? drink.category : 'other'
  const reliability = RELIABILITY_LEVELS.includes(drink.source?.reliability)
    ? drink.source.reliability
    : (drink.sample ? 'estimated' : 'user')
  return {
    ...drink,
    category,
    servingMl: drink.servingMl ?? null,
    proteinG: drink.proteinG ?? null,
    caffeineMg: drink.caffeineMg ?? null,
    sugarG: drink.sugarG === undefined ? null : drink.sugarG,
    source: {
      label: drink.source?.label || (drink.sample ? SAMPLE_SOURCE.label : '사용자 입력'),
      url: drink.source?.url ?? null,
      checkedAt: drink.source?.checkedAt ?? null,
      reliability,
    },
  }
}

export function normalizeDrinks(drinks) {
  return drinks.map(normalizeDrink)
}
