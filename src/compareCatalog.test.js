import assert from 'node:assert/strict'
import { PRODUCT_CATALOG, productToDrink } from './productCatalog.js'
import { applyDrinkEdit } from './drinkModel.js'
import { buildCompareOptions, catalogOptionId, initialCompareOptions, mineOptionId, toggleCompareProduct } from './compareCatalog.js'
import { compareByVolume, compareDrinkChoices } from './chaeum_core.js'

const cafe = PRODUCT_CATALOG.find((item) => item.kind === 'cafe')
const packaged = PRODUCT_CATALOG.find((item) => item.category === 'protein')
const original = productToDrink(cafe)
const edited = applyDrinkEdit(original, { ...original, caffeineMg: 1 })
const mine = [edited]
const before = JSON.stringify({ mine, products: PRODUCT_CATALOG })
const options = buildCompareOptions(mine, PRODUCT_CATALOG)
assert.equal(options.length, PRODUCT_CATALOG.length + mine.length)
assert.equal(new Set(options.map((option) => option.value)).size, options.length)
assert.equal(options.find((option) => option.value === mineOptionId(cafe.id)).drink.caffeineMg, 1)
assert.equal(options.find((option) => option.value === catalogOptionId(cafe.id)).drink.caffeineMg, original.caffeineMg)

const seed = { catalogIds: [cafe.id, packaged.id] }
const both = initialCompareOptions(options, seed)
assert.deepEqual(both, { left: catalogOptionId(cafe.id), right: catalogOptionId(packaged.id) })
assert.deepEqual(initialCompareOptions(options, { catalogIds: [cafe.id] }), { left: catalogOptionId(cafe.id), right: '' })
assert.equal(initialCompareOptions(options, { mineId: cafe.id }).left, mineOptionId(cafe.id))
assert.ok(initialCompareOptions(buildCompareOptions([], PRODUCT_CATALOG)).right)
const left = options.find((option) => option.value === both.left).drink
const right = options.find((option) => option.value === both.right).drink
assert.equal(compareByVolume(left, right, 100).comparable, false)
const entries = Object.freeze([])
const result = compareDrinkChoices(entries, left, right, 1, 1, {})
assert.equal(result.leftExpected.caffeineMg, Math.round(original.caffeineMg))
assert.equal(entries.length, 0)
assert.equal(JSON.stringify({ mine, products: PRODUCT_CATALOG }), before)

let ids = toggleCompareProduct([], cafe.id)
const first = ids
ids = toggleCompareProduct(ids, packaged.id)
assert.deepEqual(first, [cafe.id])
assert.deepEqual(ids, [cafe.id, packaged.id])
assert.deepEqual(toggleCompareProduct(ids, 'third'), ids)
assert.deepEqual(toggleCompareProduct(ids, cafe.id), [packaged.id])
console.log('내 음료·카탈로그 원본 독립 비교와 선택 불변성 테스트 통과')
