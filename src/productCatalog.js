import { proteinConsumed } from './chaeum_core.js'
import { NUTRIENT_KEYS, normalizeDrink } from './drinkModel.js'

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

function nutrientSources(product, source) {
  const next = {}
  for (const key of NUTRIENT_KEYS) {
    next[key] = product[key] == null
      ? { label: '미확인', url: source.url, checkedAt: source.checkedAt, reliability: 'unverified' }
      : { ...source }
  }
  return next
}

function product(fields) {
  const source = officialSource(fields.sourceLabel, fields.sourceUrl)
  const item = {
    barcode: null,
    units: UNITS,
    sample: false,
    ...fields,
    source,
  }
  return {
    ...item,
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
]

function toServing(value, basisMl, servingMl) {
  if (value == null) return null
  if (!(basisMl > 0) || !(servingMl > 0) || basisMl === servingMl) return value
  return proteinConsumed(value, basisMl, servingMl)
}

// 카탈로그 제품을 기존 내 음료 형태로 바꾼다. 영양 계산은 drinkModel·chaeum_core를 그대로 쓴다.
export function productToDrink(item) {
  const servingMl = item.servingMl ?? item.volumeMl ?? null
  const basisMl = item.nutritionBasisMl ?? servingMl
  const caffeineBasisMl = item.caffeineBasisMl ?? basisMl
  return normalizeDrink({
    id: item.id,
    catalogId: item.id,
    name: item.name,
    manufacturer: item.manufacturer ?? null,
    brand: item.brand ?? null,
    category: item.category,
    barcode: item.barcode ?? null,
    volumeMl: item.volumeMl ?? null,
    servingMl,
    version: item.version ?? null,
    proteinG: toServing(item.proteinG, basisMl, servingMl),
    sugarG: toServing(item.sugarG, basisMl, servingMl),
    caffeineMg: toServing(item.caffeineMg, caffeineBasisMl, servingMl),
    nutritionBasis: item.nutritionBasis ?? null,
    nutritionBasisMl: item.nutritionBasisMl ?? null,
    caffeineBasisMl,
    units: item.units ?? UNITS,
    source: item.source,
    nutrientSources: item.nutrientSources,
    sample: false,
  })
}

export function searchCatalog(products, { query = '', category = 'all' } = {}) {
  const q = query.trim().toLowerCase()
  return products.filter((item) => {
    if (category && category !== 'all' && item.category !== category) return false
    if (!q) return true
    return [item.name, item.brand, item.manufacturer, item.version]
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
