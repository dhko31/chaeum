import { DRINK_CATEGORIES, RELIABILITY_LEVELS } from './chaeum_core.js'
import { convertFact, factFromStored, numericFromFact, scaleFact } from './nutrientFact.js'

const SAMPLE_SOURCE = {
  label: '화면 확인용 예시 값',
  url: null,
  checkedAt: null,
  reliability: 'estimated',
}

const USER_SOURCE = {
  label: '사용자 입력',
  url: null,
  checkedAt: null,
  reliability: 'user',
}

const UNVERIFIED_SOURCE = {
  label: '미확인',
  url: null,
  checkedAt: null,
  reliability: 'unverified',
}

export const NUTRIENT_KEYS = ['proteinG', 'caffeineMg', 'sugarG']

function cleanSource(source, fallback) {
  const reliability = RELIABILITY_LEVELS.includes(source?.reliability) ? source.reliability : fallback.reliability
  return {
    label: source?.label || fallback.label,
    url: source?.url ?? null,
    checkedAt: source?.checkedAt ?? null,
    reliability,
  }
}

function defaultSource(drink) {
  if (drink.source) return cleanSource(drink.source, drink.sample ? SAMPLE_SOURCE : USER_SOURCE)
  if (drink.sample) return SAMPLE_SOURCE
  return USER_SOURCE
}

// 영양성분별 출처. 값이 없으면 미확인으로 두고, 이후 성분마다 다른 출처를 붙일 수 있다.
function nutrientUnit(key) {
  return key === 'caffeineMg' ? 'mg' : 'g'
}

function normalizeNutrientFacts(drink) {
  const basisMl = drink.servingMl ?? drink.nutritionBasisMl ?? null
  return {
    proteinG: factFromStored(drink.proteinG, drink.nutrientFacts?.proteinG, 'g', basisMl),
    caffeineMg: factFromStored(drink.caffeineMg, drink.nutrientFacts?.caffeineMg, 'mg', basisMl),
    sugarG: factFromStored(drink.sugarG, drink.nutrientFacts?.sugarG, 'g', basisMl),
  }
}

function normalizeNutrientSources(drink, source) {
  const next = {}
  for (const key of NUTRIENT_KEYS) {
    const fact = drink.nutrientFacts?.[key]
    const known = drink[key] != null || fact?.kind === 'lessThan' || fact?.kind === 'notDetected'
    if (!known) next[key] = { ...UNVERIFIED_SOURCE }
    else next[key] = cleanSource(drink.nutrientSources?.[key], source)
  }
  return next
}

// 카페 메뉴는 브랜드가 달라도 이름이 같아 '브랜드 메뉴 · 온도·크기'로 부른다.
// 이름이 '메뉴 · 버전' 꼴 그대로일 때만 붙이고, 사용자가 바꾼 이름은 건드리지 않는다.
export function brandedName(item) {
  const { name, brand, version } = item
  if (!brand || !version || typeof name !== 'string') return name
  if (!name.endsWith(` · ${version}`) || name.startsWith(brand)) return name
  return `${brand} ${name}`
}

// 예전 저장 데이터에도 분류·용량·출처 칸을 채워 이후 비교에 쓸 수 있게 한다.
export function normalizeDrink(drink) {
  const category = DRINK_CATEGORIES.includes(drink.category) ? drink.category : 'other'
  const source = defaultSource(drink)
  const normalized = {
    ...drink,
    name: brandedName(drink),
    category,
    servingMl: drink.servingMl ?? null,
    proteinG: drink.proteinG ?? null,
    caffeineMg: drink.caffeineMg ?? null,
    sugarG: drink.sugarG === undefined ? null : drink.sugarG,
    catalogId: drink.catalogId ?? null,
    manufacturer: drink.manufacturer ?? null,
    brand: drink.brand ?? null,
    barcode: drink.barcode ?? null,
    volumeMl: drink.volumeMl ?? null,
    version: drink.version ?? null,
    nutritionBasis: drink.nutritionBasis ?? null,
    nutritionBasisMl: drink.nutritionBasisMl ?? null,
    labeledFacts: drink.labeledFacts ?? null,
    conversions: drink.conversions ?? null,
    source,
  }
  const nutrientFacts = normalizeNutrientFacts(normalized)
  return {
    ...normalized,
    proteinG: numericFromFact(nutrientFacts.proteinG),
    caffeineMg: numericFromFact(nutrientFacts.caffeineMg),
    sugarG: numericFromFact(nutrientFacts.sugarG),
    nutrientFacts,
    nutrientSources: normalizeNutrientSources({ ...normalized, nutrientFacts }, source),
  }
}

export function normalizeDrinks(drinks) {
  return drinks.map(normalizeDrink)
}

function sameNutrient(left, right) {
  if (left == null && right == null) return true
  return left === right
}

function sameServing(left, right) {
  if (left == null && right == null) return true
  return left === right
}

function factsFromLabeled(drink, servingMl) {
  const basisMl = drink.nutritionBasisMl ?? drink.servingMl
  const caffeineBasisMl = drink.labeledFacts.caffeineMg?.basisMl ?? drink.caffeineBasisMl
  return {
    proteinG: convertFact(drink.labeledFacts.proteinG, drink.labeledFacts.proteinG?.basisMl ?? basisMl, servingMl),
    caffeineMg: convertFact(drink.labeledFacts.caffeineMg, caffeineBasisMl, servingMl),
    sugarG: convertFact(drink.labeledFacts.sugarG, drink.labeledFacts.sugarG?.basisMl ?? basisMl, servingMl),
  }
}

function hasUserNutrientEdit(drink) {
  return NUTRIENT_KEYS.some((key) => drink.nutrientSources?.[key]?.reliability === 'user')
}

function factsFromServing(drink, servingMl) {
  if (!(drink.servingMl > 0) || !(servingMl > 0)) return drink.nutrientFacts
  const portion = servingMl / drink.servingMl
  return {
    proteinG: scaleFact({ ...drink.nutrientFacts.proteinG, basisMl: drink.servingMl }, portion),
    caffeineMg: scaleFact({ ...drink.nutrientFacts.caffeineMg, basisMl: drink.servingMl }, portion),
    sugarG: scaleFact({ ...drink.nutrientFacts.sugarG, basisMl: drink.servingMl }, portion),
  }
}

// 제공량만 바뀌면 현재 적용 중인 값으로 다시 환산한다. 사용자 수정 뒤에는 원본 표시값으로 되돌리지 않는다.
function reconvertForServing(drink, servingMl) {
  const nutrientFacts = drink.labeledFacts && !hasUserNutrientEdit(drink)
    ? factsFromLabeled(drink, servingMl)
    : factsFromServing(drink, servingMl)
  return {
    ...drink,
    servingMl,
    nutrientFacts,
    proteinG: numericFromFact(nutrientFacts.proteinG),
    caffeineMg: numericFromFact(nutrientFacts.caffeineMg),
    sugarG: numericFromFact(nutrientFacts.sugarG),
  }
}

// 이름만 바꾸면 기존 출처를 유지하고, 영양성분이 바뀌면 그 값을 사용자 입력으로 표시한다.
export function applyDrinkEdit(prev, next) {
  if (!prev) {
    return normalizeDrink({
      ...next,
      sample: false,
      source: USER_SOURCE,
    })
  }

  const current = normalizeDrink(prev)
  const merged = {
    ...current,
    ...next,
    sample: Boolean(current.sample),
    source: current.source,
    nutrientSources: { ...current.nutrientSources },
  }

  let nutrientChanged = false
  for (const key of NUTRIENT_KEYS) {
    if (!sameNutrient(current[key], next[key])) {
      nutrientChanged = true
      merged.nutrientSources[key] = next[key] == null ? { ...UNVERIFIED_SOURCE } : { ...USER_SOURCE }
      merged.nutrientFacts = {
        ...(merged.nutrientFacts || current.nutrientFacts),
        [key]: next[key] == null
          ? { kind: 'missing', value: null, unit: nutrientUnit(key), basisMl: next.servingMl ?? current.servingMl, lessThan: null, labeledText: '미입력' }
          : { kind: 'exact', value: next[key], unit: nutrientUnit(key), basisMl: next.servingMl ?? current.servingMl, lessThan: null, labeledText: `${next[key]}${nutrientUnit(key)}` },
      }
    }
  }

  const servingChanged = !sameServing(current.servingMl, next.servingMl)
  if (servingChanged && !nutrientChanged && next.servingMl > 0) {
    const reconverted = reconvertForServing(current, next.servingMl)
    return normalizeDrink({
      ...merged,
      ...reconverted,
      name: merged.name,
      source: current.source,
      nutrientSources: current.nutrientSources,
      labeledFacts: current.labeledFacts,
      nutritionBasis: current.nutritionBasis,
      nutritionBasisMl: current.nutritionBasisMl,
      caffeineBasisMl: current.caffeineBasisMl,
    })
  }

  if (nutrientChanged) merged.source = { ...USER_SOURCE }
  return normalizeDrink(merged)
}
