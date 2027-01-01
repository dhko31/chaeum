import assert from 'node:assert'
import { applyDrinkEdit, normalizeDrink, normalizeDrinks } from './drinkModel.js'
import { compareByVolume, compareDrinkNutrients, dailySummary, intakeFromDrink, previewDailySummary } from './chaeum_core.js'
import { factText } from './nutrientFact.js'
import {
  CAFE_BRANDS, CATALOG_CATEGORIES, CATALOG_RESEARCH, PRODUCT_CATALOG, addCatalogDrink, catalogMetaText, findCatalogDrink, productToDrink, searchCatalog,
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
assert.strictEqual(orzo.nutrientFacts.caffeineMg.kind, 'notDetected')
assert.strictEqual(factText(orzo.nutrientFacts.caffeineMg, 'mg'), '불검출')
assert.notStrictEqual(banana.caffeineMg, orzo.caffeineMg)
assert.strictEqual(banana.nutrientFacts.sugarG.kind, 'exact')
assert.strictEqual(banana.nutrientFacts.caffeineMg.kind, 'missing')

const americanoItem = PRODUCT_CATALOG.find((item) => item.id === 'maeil-barista-oneday-americano-1000')
const americano = productToDrink(americanoItem)
assert.strictEqual(americano.proteinG, null)
assert.strictEqual(americano.nutrientFacts.proteinG.kind, 'lessThan')
assert.strictEqual(factText(americano.nutrientFacts.proteinG, 'g'), '1g 미만')
assert.strictEqual(americano.nutrientSources.proteinG.reliability, 'official')
assert.strictEqual(americano.sugarG, 0)
assert.strictEqual(americano.caffeineMg, 30)
assert.strictEqual(americano.servingMl, 100)
assert.strictEqual(americano.volumeMl, 1000)
assert.strictEqual(americano.nutritionBasisMl, 100)
assert.strictEqual(americano.labeledFacts.caffeineMg.value, 300)
assert.strictEqual(americano.labeledFacts.caffeineMg.basisMl, 1000)
assert.ok(americano.conversions.some((note) => note.key === 'caffeineMg' && note.fromMl === 1000 && note.toMl === 100))
assert.strictEqual(americano.nutrientSources.caffeineMg.checkedAt, '2026-12-30')

// 1L 제품: 100mL, 제공량, 한 병 전체
assert.deepStrictEqual(
  [intakeFromDrink(americano, 1).caffeineMg, intakeFromDrink(americano, 1).drankMl, intakeFromDrink(americano, 1).sugarG],
  [30, 100, 0]
)
const wholeBottle = intakeFromDrink(americano, 1000 / americano.servingMl)
assert.deepStrictEqual([wholeBottle.caffeineMg, wholeBottle.drankMl, wholeBottle.sugarG, wholeBottle.proteinG], [300, 1000, 0, null])
assert.strictEqual(intakeFromDrink(americano, 1).proteinG, null)

const soy950Drink = productToDrink(soy950)
const sameVolume = compareByVolume(productToDrink(soy190), soy950Drink, 100)
assert.strictEqual(sameVolume.comparable, true)
assert.deepStrictEqual([sameVolume.nutrients.left.drankMl, sameVolume.nutrients.right.drankMl], [100, 100])
assert.ok(Math.abs(sameVolume.nutrients.left.proteinG - (9 / 190) * 100) < 1e-10)
assert.ok(Math.abs(sameVolume.nutrients.right.proteinG - 4.75) < 1e-10)
assert.ok(Math.abs(sameVolume.nutrients.protein.delta - (4.75 - (9 / 190) * 100)) < 1e-10)
assert.strictEqual(sameVolume.nutrients.protein.displayDelta, 0)
assert.notStrictEqual(sameVolume.nutrients.protein.delta, 0)

const ndCompare = compareDrinkNutrients(americano, orzo, 1, 0.1)
assert.strictEqual(ndCompare.caffeine.comparable, false)
assert.strictEqual(ndCompare.caffeine.notDetected, true)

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

const servingChanged = applyDrinkEdit(productToDrink(soy190), { ...productToDrink(soy190), servingMl: 100 })
assert.strictEqual(servingChanged.servingMl, 100)
assert.ok(servingChanged.proteinG < 9)
assert.strictEqual(servingChanged.labeledFacts.proteinG.value, 9)
assert.strictEqual(servingChanged.labeledFacts.proteinG.basisMl, 190)
assert.strictEqual(servingChanged.source.reliability, 'official')
assert.strictEqual(servingChanged.nutrientSources.proteinG.reliability, 'official')
assert.strictEqual(servingChanged.nutritionBasisMl, 190)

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
const history = dailySummary([frozenEntry], { bedtimeMin: 0, proteinGoalG: 65 })
assert.deepStrictEqual([history.proteinG, history.sugarG], [9, 1.8])
assert.strictEqual(edited.proteinG, 20)
assert.strictEqual(frozenEntry.proteinG, catalogDrink.proteinG)

const preview = previewDailySummary([], catalogDrink, 1, { bedtimeMin: 0, proteinGoalG: 65 })
assert.deepStrictEqual([preview.proteinG, preview.sugarG, preview.caffeineMissingCount], [9, 1.8, 1])
const compared = compareDrinkNutrients(banana, orzo, 1, 0.2)
assert.deepStrictEqual(compared.sugar, { comparable: true, delta: 0.4, displayDelta: 0.4 })
assert.strictEqual(compared.caffeine.comparable, false)
assert.strictEqual(compared.caffeine.delta, null)
assert.strictEqual(intakeFromDrink(banana, 1).sugarG, 0)
assert.strictEqual(intakeFromDrink(banana, 1).caffeineMg, null)

for (const item of PRODUCT_CATALOG) {
  assert.ok(item.source.url)
  assert.ok(item.source.checkedAt)
  assert.ok(item.source.reliability === 'official')
  assert.ok(item.manufacturer)
  assert.ok(item.brand)
  assert.ok(item.version)
  assert.ok(item.labeledFacts.proteinG)
  assert.ok(item.labeledFacts.caffeineMg)
  assert.ok(item.labeledFacts.sugarG)
  assert.ok(item.nutrientSources.proteinG.checkedAt)
  assert.ok(item.nutrientSources.caffeineMg.checkedAt)
  assert.ok(item.nutrientSources.sugarG.checkedAt)
  const drink = productToDrink(item)
  assert.ok(drink.labeledFacts)
  assert.ok(drink.nutrientFacts)
  if (item.kind === 'cafe') {
    assert.strictEqual(item.volumeMl, null)
    assert.strictEqual(item.servingMl, null)
    assert.strictEqual(item.nutritionBasisMl, null)
    assert.ok(item.cupCapacityMl > 0)
    assert.ok(item.temperature === 'hot' || item.temperature === 'ice')
    assert.ok(item.nutritionBasisLabel)
    assert.strictEqual(drink.servingMl, null)
    assert.strictEqual(drink.volumeMl, null)
    assert.notStrictEqual(drink.servingMl, item.cupCapacityMl)
    assert.ok(catalogMetaText(item).includes('컵용량'))
    assert.ok(catalogMetaText(item).includes('표시 제공량'))
  } else {
    assert.ok(item.volumeMl > 0)
    assert.ok(item.servingMl > 0)
    assert.ok(item.nutritionBasisMl > 0)
  }
}

const cafeBrands = ['스타벅스', '메가MGC커피', '컴포즈커피']
for (const brand of cafeBrands) {
  const items = PRODUCT_CATALOG.filter((item) => item.brand === brand)
  assert.ok(items.length >= 5 && items.length <= 10)
}

const icedLatte = productToDrink(PRODUCT_CATALOG.find((item) => item.id === 'starbucks-caffe-latte-ice-tall'))
assert.strictEqual(icedLatte.proteinG, 6)
assert.strictEqual(icedLatte.sugarG, 9)
assert.strictEqual(icedLatte.caffeineMg, 75)
assert.strictEqual(icedLatte.cupCapacityMl, 355)
assert.strictEqual(intakeFromDrink(icedLatte, 1).proteinG, 6)
assert.strictEqual(intakeFromDrink(icedLatte, 1).drankMl, null)

const composeAmericano = productToDrink(PRODUCT_CATALOG.find((item) => item.id === 'compose-americano-hot-591'))
assert.strictEqual(composeAmericano.proteinG, 0.83)
assert.strictEqual(composeAmericano.caffeineMg, 185.81)
assert.strictEqual(composeAmericano.sugarG, null)
assert.strictEqual(composeAmericano.nutrientSources.sugarG.reliability, 'unverified')
assert.strictEqual(composeAmericano.nutrientFacts.sugarG.kind, 'missing')

const soyVsCafe = compareDrinkNutrients(productToDrink(soy190), icedLatte, 1, 1)
assert.strictEqual(soyVsCafe.protein.comparable, true)
assert.ok(Math.abs(soyVsCafe.protein.delta - (6 - 9)) < 1e-10)
const volumeBlocked = compareByVolume(productToDrink(soy190), icedLatte, 100)
assert.strictEqual(volumeBlocked.comparable, false)

assert.ok(searchCatalog(PRODUCT_CATALOG, { query: '스타벅스' }).length >= 5)
// 빈 분류는 버튼으로 내보내지 않는다.
assert.ok(CATALOG_CATEGORIES.every((category) => searchCatalog(PRODUCT_CATALOG, { category }).length > 0))
assert.ok(CATALOG_CATEGORIES.includes('protein') && CATALOG_CATEGORIES.includes('coffee'))
// 카페 메뉴만 모아 볼 수 있고, 브랜드로 좁힐 수 있다.
const cafeOnly = searchCatalog(PRODUCT_CATALOG, { category: 'cafe' })
assert.deepStrictEqual([...new Set(cafeOnly.map((item) => item.brand))], CAFE_BRANDS)
assert.ok(CAFE_BRANDS.length >= 3 && !CAFE_BRANDS.includes('매일두유'))
assert.ok(searchCatalog(PRODUCT_CATALOG, { category: 'cafe', query: '컴포즈커피' }).every((item) => item.brand === '컴포즈커피'))
assert.ok(searchCatalog(PRODUCT_CATALOG, { query: 'ICE' }).some((item) => item.brand === '메가MGC커피'))
assert.ok(CATALOG_RESEARCH.some((row) => row.item.includes('총당류')))
assert.ok(CATALOG_RESEARCH.every((row) => row.reason && row.brand && row.item))

console.log('제품 카탈로그 테스트 통과')
