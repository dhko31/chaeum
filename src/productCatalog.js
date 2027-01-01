import { DRINK_CATEGORIES } from './chaeum_core.js'
import { CAFE_FIELDS, CATALOG_RESEARCH } from './cafeCatalog.js'
import { NUTRIENT_KEYS, normalizeDrink } from './drinkModel.js'
import {
  convertFact, exactFact, factText, lessThanFact, missingFact, notDetectedFact, numericFromFact,
} from './nutrientFact.js'

export { CATALOG_RESEARCH }

export const CATALOG_CHECKED_AT = '2026-12-30'

export const CATEGORY_LABELS = {
  protein: '단백질 음료',
  soy: '두유',
  coffee: '커피',
  tea: '차',
  energy: '에너지음료',
  convenience: '편의점',
  other: '기타',
}

const UNITS = { volume: 'mL', protein: 'g', caffeine: 'mg', sugar: 'g' }

function officialSource(label, url) {
  return { label, url, checkedAt: CATALOG_CHECKED_AT, reliability: 'official' }
}

function catalogFact(value, unit, basisMl, kind, lessThan) {
  if (kind === 'lessThan') return lessThanFact(lessThan, unit, basisMl)
  if (kind === 'notDetected') return notDetectedFact(unit, basisMl)
  if (value == null) return missingFact(unit, basisMl)
  return exactFact(value, unit, basisMl)
}

function labeledFactsOf(fields) {
  const basisMl = fields.nutritionBasisMl
  const caffeineBasisMl = fields.caffeineBasisMl ?? basisMl
  return {
    proteinG: catalogFact(fields.proteinG, 'g', basisMl, fields.proteinKind, fields.proteinLessThan),
    caffeineMg: catalogFact(fields.caffeineMg, 'mg', caffeineBasisMl, fields.caffeineKind, fields.caffeineLessThan),
    sugarG: catalogFact(fields.sugarG, 'g', basisMl, fields.sugarKind, fields.sugarLessThan),
  }
}

function nutrientSources(product, source) {
  const next = {}
  for (const key of NUTRIENT_KEYS) {
    const fact = product.labeledFacts?.[key]
    const known = fact && fact.kind !== 'missing'
    next[key] = known
      ? { ...source }
      : { label: '미확인', url: source.url, checkedAt: source.checkedAt, reliability: 'unverified' }
  }
  return next
}

function product(fields) {
  const source = officialSource(fields.sourceLabel, fields.sourceUrl)
  const labeledFacts = labeledFactsOf(fields)
  const item = {
    barcode: null,
    units: UNITS,
    sample: false,
    ...fields,
    labeledFacts,
    source,
  }
  return {
    ...item,
    proteinG: numericFromFact(labeledFacts.proteinG),
    caffeineMg: numericFromFact(labeledFacts.caffeineMg),
    sugarG: numericFromFact(labeledFacts.sugarG),
    nutrientSources: nutrientSources(item, source),
  }
}

// 공식 제조사 페이지에서 확인한 값만 둔다. 카페인 미표기는 null, 당류 0g은 0이다.
export const PRODUCT_CATALOG = [
  product({
    id: 'maeil-selex-profit-banana-250',
    manufacturer: '(주)함소아제약',
    brand: '셀렉스',
    name: '셀렉스 프로핏 완전단백질 음료 바나나',
    category: 'protein',
    volumeMl: 250,
    servingMl: 250,
    version: '250mL',
    proteinG: 20,
    caffeineMg: null,
    sugarG: 0,
    nutritionBasis: 'total',
    nutritionBasisMl: 250,
    caffeineBasisMl: 250,
    sourceLabel: '매일유업 공식 제품 가이드',
    sourceUrl: 'https://productguide.maeil.com/products/ep-fcd1a148c39b',
  }),
  product({
    id: 'maeil-selex-profit-mocha-250',
    manufacturer: '매일유업',
    brand: '셀렉스',
    name: '셀렉스 프로핏 완전단백질 음료 모카 초콜릿',
    category: 'protein',
    volumeMl: 250,
    servingMl: 250,
    version: '250mL',
    proteinG: 20,
    caffeineMg: null,
    sugarG: 0,
    nutritionBasis: 'total',
    nutritionBasisMl: 250,
    caffeineBasisMl: 250,
    sourceLabel: '매일유업 공식 제품 가이드',
    sourceUrl: 'https://productguide.maeil.com/products/op-ec9c0cf55ee2',
  }),
  product({
    id: 'maeil-selex-wpi-choco-330',
    manufacturer: '매일유업',
    brand: '셀렉스',
    name: '셀렉스 프로핏 스포츠 WPI 드링크 초콜릿',
    category: 'protein',
    volumeMl: 330,
    servingMl: 330,
    version: '330mL',
    proteinG: 20,
    caffeineMg: null,
    sugarG: 0,
    nutritionBasis: 'total',
    nutritionBasisMl: 330,
    caffeineBasisMl: 330,
    sourceLabel: '매일유업 공식 제품 가이드',
    sourceUrl: 'https://productguide.maeil.com/products/wpi',
  }),
  product({
    id: 'maeil-selex-wild-choco-350',
    manufacturer: '(주)삼양패키징',
    brand: '셀렉스',
    name: '셀렉스 프로핏 스포츠 와일드 초코',
    category: 'protein',
    volumeMl: 350,
    servingMl: 350,
    version: '350mL',
    proteinG: 45,
    caffeineMg: null,
    sugarG: 0,
    nutritionBasis: 'total',
    nutritionBasisMl: 350,
    caffeineBasisMl: 350,
    sourceLabel: '매일유업 공식 제품 가이드',
    sourceUrl: 'https://productguide.maeil.com/products/350ml',
  }),
  product({
    id: 'maeil-selex-protein-original-190',
    manufacturer: '매일유업',
    brand: '셀렉스',
    name: '셀렉스 프로틴 음료 오리지널',
    category: 'protein',
    volumeMl: 190,
    servingMl: 190,
    version: '190mL',
    proteinG: 12,
    caffeineMg: null,
    sugarG: 14,
    nutritionBasis: 'total',
    nutritionBasisMl: 190,
    caffeineBasisMl: 190,
    sourceLabel: '매일유업 공식 제품 가이드',
    sourceUrl: 'https://productguide.maeil.com/products/190ml-a5e15f04',
  }),
  product({
    id: 'namyang-takefit-max-250',
    manufacturer: '남양유업',
    brand: '테이크핏',
    name: '테이크핏 맥스',
    category: 'protein',
    volumeMl: 250,
    servingMl: 250,
    version: '250mL',
    proteinG: 24,
    caffeineMg: null,
    sugarG: null,
    nutritionBasis: 'total',
    nutritionBasisMl: 250,
    caffeineBasisMl: 250,
    sourceLabel: '남양유업 공식 제품 페이지',
    sourceUrl: 'https://company.namyangi.com/ko/brand/prd/detail?prdSn=111',
  }),
  product({
    id: 'maeil-soy-highprotein-190',
    manufacturer: '매일유업',
    brand: '매일두유',
    name: '매일두유 고단백',
    category: 'soy',
    volumeMl: 190,
    servingMl: 190,
    version: '190mL',
    proteinG: 12,
    caffeineMg: null,
    sugarG: 1.2,
    nutritionBasis: 'total',
    nutritionBasisMl: 190,
    caffeineBasisMl: 190,
    sourceLabel: '매일유업 공식 제품 가이드',
    sourceUrl: 'https://productguide.maeil.com/products/190ml',
  }),
  product({
    id: 'maeil-soy-highprotein-blackbean-190',
    manufacturer: '매일유업',
    brand: '매일두유',
    name: '매일두유 고단백 검은콩',
    category: 'soy',
    volumeMl: 190,
    servingMl: 190,
    version: '190mL',
    proteinG: 12,
    caffeineMg: null,
    sugarG: 1.7,
    nutritionBasis: 'total',
    nutritionBasisMl: 190,
    caffeineBasisMl: 190,
    sourceLabel: '매일유업 공식 제품 가이드',
    sourceUrl: 'https://productguide.maeil.com/products/op-a40b276f5faf',
  }),
  product({
    id: 'maeil-soy-original-190',
    manufacturer: '매일유업',
    brand: '매일두유',
    name: '매일두유 오리지널',
    category: 'soy',
    volumeMl: 190,
    servingMl: 190,
    version: '190mL',
    proteinG: 9,
    caffeineMg: null,
    sugarG: 1.4,
    nutritionBasis: 'total',
    nutritionBasisMl: 190,
    caffeineBasisMl: 190,
    sourceLabel: '매일유업 공식 제품 가이드',
    sourceUrl: 'https://productguide.maeil.com/products/190ml-653f7000',
  }),
  product({
    id: 'maeil-soy-999-190',
    manufacturer: '매일유업',
    brand: '매일두유',
    name: '매일두유 99.9',
    category: 'soy',
    volumeMl: 190,
    servingMl: 190,
    version: '190mL',
    proteinG: 9,
    caffeineMg: null,
    sugarG: 1.8,
    nutritionBasis: 'total',
    nutritionBasisMl: 190,
    caffeineBasisMl: 190,
    sourceLabel: '매일유업 공식 제품 가이드',
    sourceUrl: 'https://productguide.maeil.com/products/99-9-190ml',
  }),
  product({
    id: 'maeil-soy-999-950',
    manufacturer: '매일유업',
    brand: '매일두유',
    name: '매일두유 99.9 플레인 저당두유',
    category: 'soy',
    volumeMl: 950,
    servingMl: 200,
    version: '950mL',
    proteinG: 9.5,
    caffeineMg: null,
    sugarG: 2,
    nutritionBasis: 'serving',
    nutritionBasisMl: 200,
    caffeineBasisMl: 200,
    sourceLabel: '매일유업 공식 제품 가이드',
    sourceUrl: 'https://productguide.maeil.com/products/99-9-950ml',
  }),
  product({
    id: 'maeil-barista-oneday-latte-350',
    manufacturer: '(주)삼양패키징',
    brand: '바리스타룰스',
    name: '바리스타룰스 원데이 저당 라떼',
    category: 'coffee',
    volumeMl: 350,
    servingMl: 350,
    version: '350mL',
    proteinG: 3.8,
    caffeineMg: 100,
    sugarG: 4,
    nutritionBasis: 'total',
    nutritionBasisMl: 350,
    caffeineBasisMl: 350,
    sourceLabel: '매일유업 공식 제품 가이드',
    sourceUrl: 'https://productguide.maeil.com/products/op-90ea5ac86ac2',
  }),
  product({
    id: 'maeil-barista-dolce-latte-325',
    manufacturer: '매일유업',
    brand: '바리스타룰스',
    name: '바리스타룰스 돌체라떼',
    category: 'coffee',
    volumeMl: 325,
    servingMl: 325,
    version: '325mL',
    proteinG: 6,
    caffeineMg: 120,
    sugarG: 30,
    nutritionBasis: 'total',
    nutritionBasisMl: 325,
    caffeineBasisMl: 325,
    sourceLabel: '매일유업 공식 제품 가이드',
    sourceUrl: 'https://productguide.maeil.com/products/op-47c0121cbc77',
  }),
  product({
    id: 'maeil-barista-oneday-americano-1000',
    manufacturer: '(주)삼양패키징',
    brand: '바리스타룰스',
    name: '바리스타룰스 원데이 아메리카노',
    category: 'coffee',
    volumeMl: 1000,
    servingMl: 100,
    version: '1L',
    proteinG: null,
    proteinKind: 'lessThan',
    proteinLessThan: 1,
    caffeineMg: 300,
    sugarG: 0,
    nutritionBasis: 'per100ml',
    nutritionBasisMl: 100,
    caffeineBasisMl: 1000,
    sourceLabel: '매일유업 공식 제품 가이드',
    sourceUrl: 'https://productguide.maeil.com/products/op-fc677808b226',
  }),
  product({
    id: 'maeil-barista-orzo-1000',
    manufacturer: '삼양패키징',
    brand: '바리스타룰스',
    name: '바리스타룰스 오르조',
    category: 'tea',
    volumeMl: 1000,
    servingMl: 1000,
    version: '1L',
    proteinG: 1,
    caffeineMg: 0,
    caffeineKind: 'notDetected',
    sugarG: 2,
    nutritionBasis: 'total',
    nutritionBasisMl: 1000,
    caffeineBasisMl: 1000,
    sourceLabel: '매일유업 공식 제품 가이드',
    sourceUrl: 'https://productguide.maeil.com/products/op-8016793bebf5',
  }),
  product({
    id: 'maeil-amazing-oat-matcha-190',
    manufacturer: '매일유업',
    brand: '어메이징 오트',
    name: '어메이징 오트 말차',
    category: 'tea',
    volumeMl: 190,
    servingMl: 190,
    version: '190mL',
    proteinG: 1.9,
    caffeineMg: 40,
    sugarG: 4.6,
    nutritionBasis: 'total',
    nutritionBasisMl: 190,
    caffeineBasisMl: 190,
    sourceLabel: '매일유업 공식 제품 가이드',
    sourceUrl: 'https://productguide.maeil.com/products/ep-45764068c2e8',
  }),
  ...CAFE_FIELDS.map(product),
]

function conversionNote(key, labeled, converted, fromMl, toMl, source) {
  if (!labeled || labeled.kind === 'missing' || !(fromMl > 0) || !(toMl > 0) || fromMl === toMl) return null
  return {
    key,
    method: `${fromMl}mL 기준 ${factText(labeled, labeled.unit)}를 ${toMl}mL 제공량으로 환산`,
    fromMl,
    toMl,
    labeledText: factText(labeled, labeled.unit),
    convertedText: factText(converted, converted.unit),
    sourceUrl: source.url,
    sourceLabel: source.label,
    checkedAt: source.checkedAt,
  }
}

// 카탈로그 제품을 기존 내 음료 형태로 바꾼다. 영양 계산은 drinkModel·chaeum_core를 그대로 쓴다.
export function catalogMetaText(item) {
  if (item?.kind === 'cafe') {
    const temperature = item.temperature === 'ice' ? 'ICE' : item.temperature === 'hot' ? 'HOT' : '온도 미확인'
    const cup = item.cupCapacityMl != null ? `컵용량 ${item.cupCapacityMl}mL` : '컵용량 미확인'
    const serving = item.servingMl != null ? `표시 제공량 ${item.servingMl}mL` : `표시 제공량 ${item.labeledServing || '미확인'}`
    const basis = item.nutritionBasisLabel || '영양성분 기준 미확인'
    return [item.brand, CATEGORY_LABELS[item.category], temperature, item.sizeLabel, cup, serving, basis]
      .filter(Boolean)
      .join(' · ')
  }
  return `${item.brand} · ${CATEGORY_LABELS[item.category]} · 총내용량 ${item.volumeMl}mL · 제공량 ${item.servingMl}mL`
}

export function productToDrink(item) {
  // 카페 컵용량은 액체 제공량이 아니므로 servingMl로 옮기지 않는다.
  const servingMl = item.kind === 'cafe' ? (item.servingMl ?? null) : (item.servingMl ?? item.volumeMl ?? null)
  const basisMl = item.nutritionBasisMl ?? servingMl
  const caffeineBasisMl = item.caffeineBasisMl ?? basisMl
  const labeledFacts = item.labeledFacts ?? labeledFactsOf(item)
  const nutrientFacts = {
    proteinG: convertFact(labeledFacts.proteinG, basisMl, servingMl),
    caffeineMg: convertFact(labeledFacts.caffeineMg, caffeineBasisMl, servingMl),
    sugarG: convertFact(labeledFacts.sugarG, basisMl, servingMl),
  }
  const conversions = [
    conversionNote('proteinG', labeledFacts.proteinG, nutrientFacts.proteinG, basisMl, servingMl, item.source),
    conversionNote('caffeineMg', labeledFacts.caffeineMg, nutrientFacts.caffeineMg, caffeineBasisMl, servingMl, item.source),
    conversionNote('sugarG', labeledFacts.sugarG, nutrientFacts.sugarG, basisMl, servingMl, item.source),
  ].filter(Boolean)
  return normalizeDrink({
    id: item.id,
    catalogId: item.id,
    name: item.kind === 'cafe' && item.version ? `${item.name} · ${item.version}` : item.name,
    manufacturer: item.manufacturer ?? null,
    brand: item.brand ?? null,
    category: item.category,
    barcode: item.barcode ?? null,
    volumeMl: item.volumeMl ?? null,
    servingMl,
    version: item.version ?? null,
    kind: item.kind ?? null,
    temperature: item.temperature ?? null,
    sizeLabel: item.sizeLabel ?? null,
    cupCapacityMl: item.cupCapacityMl ?? null,
    labeledServing: item.labeledServing ?? null,
    nutritionBasisLabel: item.nutritionBasisLabel ?? null,
    proteinG: numericFromFact(nutrientFacts.proteinG),
    sugarG: numericFromFact(nutrientFacts.sugarG),
    caffeineMg: numericFromFact(nutrientFacts.caffeineMg),
    nutritionBasis: item.nutritionBasis ?? null,
    nutritionBasisMl: item.nutritionBasisMl ?? null,
    caffeineBasisMl,
    labeledFacts,
    nutrientFacts,
    conversions,
    units: item.units ?? UNITS,
    source: item.source,
    nutrientSources: item.nutrientSources,
    sample: false,
  })
}

// 'cafe'는 음료 종류가 아니라 판매처 구분이라 kind로 고른다. 나머지 분류는 category로 고른다.
function inCategory(item, category) {
  if (!category || category === 'all') return true
  return category === 'cafe' ? item.kind === 'cafe' : item.category === category
}

// 제품이 하나도 없는 분류는 버튼을 만들지 않는다. 제품을 넣으면 저절로 나타난다.
export const CATALOG_CATEGORIES = DRINK_CATEGORIES.filter((id) => PRODUCT_CATALOG.some((item) => item.category === id))

export const CAFE_BRANDS = [...new Set(PRODUCT_CATALOG.filter((item) => item.kind === 'cafe').map((item) => item.brand))]

export function searchCatalog(products, { query = '', category = 'all' } = {}) {
  const q = query.trim().toLowerCase()
  return products.filter((item) => {
    if (!inCategory(item, category)) return false
    if (!q) return true
    return [item.name, item.brand, item.manufacturer, item.version, item.temperature, item.sizeLabel]
      .some((value) => String(value || '').toLowerCase().includes(q))
  })
}

export function findCatalogDrink(drinks, item) {
  return drinks.find((drink) => (
    drink.catalogId === item.id
    || drink.id === item.id
    || (item.barcode && drink.barcode && drink.barcode === item.barcode)
  )) || null
}

export function addCatalogDrink(drinks, item) {
  if (findCatalogDrink(drinks, item)) return { drinks, added: false, reason: 'duplicate' }
  return { drinks: [...drinks, productToDrink(item)], added: true }
}
