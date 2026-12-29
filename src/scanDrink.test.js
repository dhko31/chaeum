import assert from 'node:assert'
import { dailySummary, intakeFromDrink, previewDailySummary } from './chaeum_core.js'
import { parseLabelText } from './labelParse.js'
import { drinkFromConfirmedScan, emptyScanForm, formFromParsed, readScanForm } from './scanDrink.js'

const parsed = parseLabelText(`바리스타룰스 원데이 아메리카노
총 내용량 1000 mL
100 mL당
단백질 1 g 미만
당류 0 g
카페인 함량 1000 mL당 300 mg`)
const form = formFromParsed(parsed)
assert.strictEqual(form.basis, 'per100')
assert.strictEqual(form.protein.kind, 'lessThan')
assert.strictEqual(form.sugar.kind, 'exact')
assert.strictEqual(form.sugar.value, '0')
assert.strictEqual(form.caffeine.value, '300')

assert.strictEqual(drinkFromConfirmedScan(form, form, 'scan-1').error != null, true)
const created = drinkFromConfirmedScan(form, form, 'scan-1', true)
assert.strictEqual(created.error, undefined)
assert.strictEqual(created.drink.servingMl, 1000)
assert.strictEqual(created.drink.nutritionBasis, 'per100')
assert.strictEqual(created.drink.labeledFacts.proteinG.kind, 'lessThan')
assert.strictEqual(created.drink.sugarG, 0)
assert.strictEqual(created.drink.caffeineMg, 300)
assert.strictEqual(created.drink.nutrientFacts.proteinG.kind, 'lessThan')
assert.strictEqual(created.drink.nutrientSources.sugarG.reliability, 'label')
assert.strictEqual(created.drink.nutrientSources.proteinG.reliability, 'label')
assert.strictEqual(created.drink.source.reliability, 'label')

const editedForm = {
  ...form,
  sugar: { kind: 'exact', value: '1.5', lessThan: '' },
}
const edited = drinkFromConfirmedScan(editedForm, form, 'scan-2', true)
assert.strictEqual(edited.drink.sugarG, 15)
assert.strictEqual(edited.drink.nutrientSources.sugarG.reliability, 'user')
assert.strictEqual(edited.drink.nutrientSources.caffeineMg.reliability, 'label')
assert.strictEqual(edited.drink.source.reliability, 'user')

const servingParsed = parseLabelText(`매일두유 99.9 플레인 저당두유
총 내용량 950 mL
1회 제공량 200 mL
단백질 9.5 g
당류 2 g
카페인 불검출`)
const servingDrink = drinkFromConfirmedScan(formFromParsed(servingParsed), formFromParsed(servingParsed), 'scan-3', true).drink
assert.strictEqual(servingDrink.servingMl, 200)
assert.strictEqual(servingDrink.volumeMl, 950)
assert.strictEqual(servingDrink.proteinG, 9.5)
assert.strictEqual(servingDrink.caffeineMg, 0)
assert.strictEqual(servingDrink.nutrientFacts.caffeineMg.kind, 'notDetected')

const incomplete = emptyScanForm()
incomplete.name = '직접 입력'
incomplete.basis = 'whole'
incomplete.volumeMl = '190'
assert.strictEqual(readScanForm(incomplete).error != null, true)

const previewDrink = servingDrink
const entries = [{ proteinG: 9, sugarG: 5, caffeineMg: 0 }]
const preview = previewDailySummary(entries, previewDrink, 1, { proteinGoalG: null, bedtimeMin: null, timeAlerts: false, pregnant: false })
const consumed = intakeFromDrink(previewDrink, 1)
assert.strictEqual(consumed.proteinG, 9.5)
assert.strictEqual(preview.proteinG, dailySummary(entries, {}).proteinG + 9.5)

const unknownCaffeineBasis = {
  name: '카페인 음료',
  volumeMl: '1000',
  servingMl: '',
  basis: 'per100',
  protein: { kind: 'exact', value: '1', lessThan: '' },
  sugar: { kind: 'exact', value: '0', lessThan: '' },
  caffeine: { kind: 'exact', value: '300', lessThan: '' },
  caffeineBasisMl: '',
}
const unknownCaffeine = drinkFromConfirmedScan(unknownCaffeineBasis, unknownCaffeineBasis, 'scan-caf', true)
assert.strictEqual(unknownCaffeine.error, undefined)
assert.strictEqual(unknownCaffeine.drink.caffeineMg, null)
assert.strictEqual(unknownCaffeine.drink.labeledFacts.caffeineMg.kind, 'missing')
assert.notStrictEqual(unknownCaffeine.drink.caffeineMg, 3000)
assert.strictEqual(unknownCaffeine.drink.caffeineBasisMl, null)
assert.strictEqual(unknownCaffeine.drink.nutrientSources.caffeineMg.reliability, 'unverified')

const emptyLess = {
  ...unknownCaffeineBasis,
  protein: { kind: 'lessThan', value: '', lessThan: '' },
  caffeine: { kind: 'missing', value: '', lessThan: '' },
}
const emptyLessDrink = drinkFromConfirmedScan(emptyLess, emptyLess, 'scan-less', true)
assert.strictEqual(emptyLessDrink.error, undefined)
assert.strictEqual(emptyLessDrink.drink.labeledFacts.proteinG.kind, 'missing')
assert.notStrictEqual(emptyLessDrink.drink.labeledFacts.proteinG.lessThan, 0)
assert.notStrictEqual(emptyLessDrink.drink.nutrientFacts.proteinG.labeledText, '0g 미만')

const before = { drinks: [{ id: 'soy' }], entries: [{ id: 'e1' }] }
const cancelled = { drinks: before.drinks, entries: before.entries }
assert.deepStrictEqual(cancelled, before)

console.log('scanDrink tests passed')
