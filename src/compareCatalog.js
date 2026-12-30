import { productToDrink } from './productCatalog.js'

// 같은 catalogId의 내 음료(사용자 수정값)와 공식 카탈로그 원본을 서로 구분한다.
export const mineOptionId = (id) => `mine:${id}`
export const catalogOptionId = (id) => `catalog:${id}`

export function buildCompareOptions(drinks, products) {
  return [
    ...drinks.map((drink) => ({ value: mineOptionId(drink.id), group: 'mine', drink })),
    ...products.map((item) => ({ value: catalogOptionId(item.id), group: 'catalog', drink: productToDrink(item) })),
  ]
}

export function initialCompareOptions(options, { mineId, catalogIds = [] } = {}) {
  const seeded = catalogIds.length ? catalogIds.map(catalogOptionId) : mineId ? [mineOptionId(mineId)] : []
  const exists = (id) => options.some((option) => option.value === id)
  const left = seeded.find(exists) ?? options[0]?.value ?? ''
  const chosenRight = seeded.find((id) => id !== left && exists(id))
  // 카탈로그에서 한 후보만 선택한 경우 임의의 두 번째 제품을 정하지 않는다.
  const right = chosenRight ?? (catalogIds.length && seeded.some(exists)
    ? '' : options.find((option) => option.value !== left)?.value ?? left)
  return { left, right }
}

// 카탈로그 검색 조건과 무관하게 두 후보를 유지하며, 이미 선택한 후보는 다시 눌러 해제한다.
export function toggleCompareProduct(ids, id) {
  if (ids.includes(id)) return ids.filter((value) => value !== id)
  if (ids.length >= 2) return ids
  return [...ids, id]
}
