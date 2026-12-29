import assert from 'node:assert'
import { applyDrinkEdit, normalizeDrink } from './drinkModel.js'
import { exactFact, missingFact } from './nutrientFact.js'

const sample = normalizeDrink({
  id: 'soy',
  name: '고단백 두유',
  proteinG: 9,
  sugarG: 5,
  caffeineMg: 0,
  servingMl: 190,
  sample: true,
  source: { label: '화면 확인용 예시 값', url: null, checkedAt: null, reliability: 'estimated' },
})

assert.strictEqual(sample.nutrientSources.proteinG.reliability, 'estimated')
assert.strictEqual(sample.nutrientSources.sugarG.reliability, 'estimated')
assert.strictEqual(normalizeDrink({ name: '수제', proteinG: 5, sugarG: null, caffeineMg: 0 }).nutrientSources.sugarG.reliability, 'unverified')

const renamed = applyDrinkEdit(sample, { ...sample, name: '두유' })
assert.strictEqual(renamed.name, '두유')
assert.strictEqual(renamed.source.reliability, 'estimated')
assert.strictEqual(renamed.source.label, '화면 확인용 예시 값')
assert.strictEqual(renamed.nutrientSources.proteinG.reliability, 'estimated')
assert.strictEqual(renamed.proteinG, 9)

const edited = applyDrinkEdit(sample, { ...sample, proteinG: 10 })
assert.strictEqual(edited.proteinG, 10)
assert.strictEqual(edited.source.reliability, 'user')
assert.strictEqual(edited.nutrientSources.proteinG.reliability, 'user')
assert.strictEqual(edited.nutrientSources.sugarG.reliability, 'estimated')
assert.strictEqual(edited.nutrientSources.caffeineMg.reliability, 'estimated')

const created = applyDrinkEdit(null, { id: 'new', name: '수제라떼', proteinG: 5, sugarG: null, caffeineMg: 0, servingMl: 300 })
assert.strictEqual(created.source.reliability, 'user')
assert.strictEqual(created.nutrientSources.proteinG.reliability, 'user')
assert.strictEqual(created.nutrientSources.sugarG.reliability, 'unverified')

const catalogLike = normalizeDrink({
  id: 'maeil-soy-999-190',
  catalogId: 'maeil-soy-999-190',
  name: '매일두유 99.9',
  brand: '매일두유',
  manufacturer: '매일유업',
  version: '190mL',
  volumeMl: 190,
  servingMl: 190,
  proteinG: 9,
  sugarG: 1.8,
  caffeineMg: null,
  source: { label: '매일유업 공식 제품 가이드', url: 'https://productguide.maeil.com/products/99-9-190ml', checkedAt: '2026-12-30', reliability: 'official' },
})
assert.strictEqual(catalogLike.catalogId, 'maeil-soy-999-190')
assert.strictEqual(catalogLike.brand, '매일두유')
const renamedCatalog = applyDrinkEdit(catalogLike, { ...catalogLike, name: '내 두유' })
assert.strictEqual(renamedCatalog.source.reliability, 'official')
assert.strictEqual(renamedCatalog.catalogId, 'maeil-soy-999-190')

const servingEdited = applyDrinkEdit(catalogLike, { ...catalogLike, servingMl: 100 })
assert.strictEqual(servingEdited.servingMl, 100)
assert.ok(servingEdited.proteinG < 9)
assert.strictEqual(servingEdited.source.reliability, 'official')
assert.strictEqual(servingEdited.nutrientSources.proteinG.reliability, 'official')
assert.strictEqual(servingEdited.nutrientSources.sugarG.reliability, 'official')
assert.strictEqual(servingEdited.nutritionBasisMl, catalogLike.nutritionBasisMl)

const labeledDrink = normalizeDrink({
  ...catalogLike,
  nutritionBasis: 'serving',
  nutritionBasisMl: 190,
  labeledFacts: {
    proteinG: exactFact(9, 'g', 190),
    sugarG: exactFact(1.8, 'g', 190),
    caffeineMg: missingFact('mg', 190),
  },
})
const userEdited = applyDrinkEdit(labeledDrink, { ...labeledDrink, proteinG: 11 })
assert.strictEqual(userEdited.proteinG, 11)
assert.strictEqual(userEdited.labeledFacts.proteinG.value, 9)
const resizedAfterEdit = applyDrinkEdit(userEdited, { ...userEdited, servingMl: 100 })
assert.ok(Math.abs(resizedAfterEdit.proteinG - (11 * 100 / 190)) < 1e-10)
assert.notStrictEqual(resizedAfterEdit.proteinG, 9 * 100 / 190)
assert.strictEqual(resizedAfterEdit.labeledFacts.proteinG.value, 9)
assert.strictEqual(resizedAfterEdit.nutrientSources.proteinG.reliability, 'user')
assert.strictEqual(resizedAfterEdit.servingMl, 100)

console.log('음료 출처 테스트 통과')
