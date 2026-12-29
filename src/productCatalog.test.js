import assert from 'node:assert'
import { applyDrinkEdit, normalizeDrink, normalizeDrinks } from './drinkModel.js'
import { compareDrinkNutrients, intakeFromDrink, previewDailySummary } from './chaeum_core.js'
import {
  PRODUCT_CATALOG, addCatalogDrink, findCatalogDrink, productToDrink, searchCatalog,
} from './productCatalog.js'

const oldUserDrink = normalizeDrink({
  id: 'soy',
  name: '고단백 두유',
  proteinG: 9,
  sugarG: 5,
  caffeineMg: 0,
  servingMl: 190,
  sample: true,
})
assert.strictEqual(oldUserDrink.catalogId, null)
assert.strictEqual(oldUserDrink.proteinG, 9)
assert.strictEqual(oldUserDrink.caffeineMg, 0)
assert.strictEqual(normalizeDrinks([{ name: '예전 기록용', sugarG: 0 }])[0].sugarG, 0)
assert.strictEqual(normalizeDrinks([{ name: '예전 기록용' }])[0].sugarG, null)

const soy190 = PRODUCT_CATALOG.find((item) => item.id === 'maeil-soy-999-190')
const soy950 = PRODUCT_CATALOG.find((item) => item.id === 'maeil-soy-999-950')
assert.ok(soy190 && soy950)
assert.notStrictEqual(soy190.id, soy950.id)
assert.strictEqual(soy190.volumeMl, 190)
assert.strictEqual(soy950.volumeMl, 950)
assert.strictEqual(productToDrink(soy190).proteinG, 9)
assert.strictEqual(productToDrink(soy950).proteinG, 9.5)
assert.strictEqual(productToDrink(soy950).servingMl, 200)

const banana = productToDrink(PRODUCT_CATALOG.find((item) => item.id === 'maeil-selex-profit-banana-250'))
assert.strictEqual(banana.sugarG, 0)
assert.strictEqual(banana.caffeineMg, null)
assert.strictEqual(banana.nutrientSources.sugarG.reliability, 'official')
assert.strictEqual(banana.nutrientSources.caffeineMg.reliability, 'unverified')

const orzo = productToDrink(PRODUCT_CATALOG.find((item) => item.id === 'maeil-barista-orzo-1000'))
assert.strictEqual(orzo.caffeineMg, 0)
assert.notStrictEqual(banana.caffeineMg, orzo.caffeineMg)

const americano = productToDrink(PRODUCT_CATALOG.find((item) => item.id === 'maeil-barista-oneday-americano-1000'))
assert.strictEqual(americano.proteinG, null)
assert.strictEqual(americano.sugarG, 0)
assert.strictEqual(americano.caffeineMg, 30)
assert.strictEqual(americano.servingMl, 100)
assert.strictEqual(americano.volumeMl, 1000)

assert.ok(searchCatalog(PRODUCT_CATALOG, { query: '매일두유' }).length >= 4)
assert.ok(searchCatalog(PRODUCT_CATALOG, { query: '바리스타룰스' }).every((item) => item.brand === '바리스타룰스'))
assert.ok(searchCatalog(PRODUCT_CATALOG, { category: 'coffee' }).every((item) => item.category === 'coffee'))
assert.strictEqual(searchCatalog(PRODUCT_CATALOG, { category: 'energy' }).length, 0)

let drinks = [oldUserDrink]
const firstAdd = addCatalogDrink(drinks, soy190)
assert.strictEqual(firstAdd.added, true)
assert.strictEqual(firstAdd.drinks.length, 2)
drinks = firstAdd.drinks
const duplicate = addCatalogDrink(drinks, soy190)
assert.strictEqual(duplicate.added, false)
assert.strictEqual(duplicate.drinks.length, 2)
assert.ok(findCatalogDrink(drinks, soy190))
const otherVolume = addCatalogDrink(drinks, soy950)
assert.strictEqual(otherVolume.added, true)
assert.strictEqual(otherVolume.drinks.length, 3)

const catalogDrink = productToDrink(soy190)
const frozenEntry = Object.freeze({
  name: catalogDrink.name,
  proteinG: catalogDrink.proteinG,
  sugarG: catalogDrink.sugarG,
  caffeineMg: catalogDrink.caffeineMg,
})
const edited = applyDrinkEdit(catalogDrink, { ...catalogDrink, proteinG: 20, name: '내가 고친 두유' })
assert.strictEqual(edited.proteinG, 20)
assert.strictEqual(edited.source.reliability, 'user')
assert.strictEqual(edited.nutrientSources.proteinG.reliability, 'user')
assert.strictEqual(edited.nutrientSources.sugarG.reliability, 'official')
assert.strictEqual(frozenEntry.proteinG, 9)
assert.strictEqual(frozenEntry.name, '매일두유 99.9')

const preview = previewDailySummary([], catalogDrink, 1, { bedtimeMin: 0, proteinGoalG: 65 })
assert.deepStrictEqual([preview.proteinG, preview.sugarG, preview.caffeineMissingCount], [9, 1.8, 1])
const compared = compareDrinkNutrients(banana, orzo, 1, 0.2)
assert.deepStrictEqual(compared.sugar, { comparable: true, delta: 0.4 })
assert.deepStrictEqual(compared.caffeine, { comparable: false, delta: null })
assert.strictEqual(intakeFromDrink(banana, 1).sugarG, 0)
assert.strictEqual(intakeFromDrink(banana, 1).caffeineMg, null)

for (const item of PRODUCT_CATALOG) {
  assert.ok(item.source.url)
  assert.ok(item.source.checkedAt)
  assert.ok(item.source.reliability === 'official')
  assert.ok(item.manufacturer)
  assert.ok(item.brand)
  assert.ok(item.version)
  assert.ok(item.volumeMl > 0)
  assert.ok(item.servingMl > 0)
}

console.log('제품 카탈로그 테스트 통과')
