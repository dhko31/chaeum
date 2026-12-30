import assert from 'node:assert/strict'
import { clockText, parseEntryWhen, sortByTime } from './entryTime.js'
import { entryHighlight } from './amountText.js'
import { brandedName, normalizeDrink } from './drinkModel.js'
import { PRODUCT_CATALOG, addCatalogDrink, productToDrink } from './productCatalog.js'
import { frequentDrinks } from './recap.js'

const now = new Date(2026, 11, 30, 21, 0)
assert.deepEqual(parseEntryWhen({ date: '2026-12-30', time: '08:05' }, now).when, { date: '2026-12-30', timeMin: 485 })
assert.deepEqual(parseEntryWhen({ date: '2026-12-29', time: '23:59' }, now).when, { date: '2026-12-29', timeMin: 1439 })
assert.deepEqual(parseEntryWhen({ date: '2026-12-30', time: '21:00' }, now).when, { date: '2026-12-30', timeMin: 1260 })
for (const bad of [{ date: '2026-12-30', time: '21:01' }, { date: '2026-12-31', time: '00:00' }, { date: '2026-02-30', time: '10:00' },
  { date: '', time: '10:00' }, { date: '2026-12-30', time: '' }, { date: '2026-12-29', time: '24:10' }]) {
  assert.ok(parseEntryWhen(bad, now).error, JSON.stringify(bad))
}
assert.equal(clockText(485), '08:05')
assert.equal(clockText(null), '시각 미확인')
assert.equal(clockText(0), '00:00')
assert.ok(parseEntryWhen({ date: '2026-12-30', time: '08:05oops' }, now).error)
assert.deepEqual(sortByTime([{ timeMin: null }, { timeMin: 0 }]).map((e) => e.timeMin), [0, null])
assert.deepEqual(sortByTime([{ timeMin: 9 }, { timeMin: 3 }]).map((e) => e.timeMin), [3, 9])

// 라떼는 단백질이 있어도 카페인을, 단백질 음료는 단백질을 크게 보여 준다.
assert.equal(entryHighlight({ category: 'coffee', proteinG: 9.3, caffeineMg: 236, sugarG: 13.8 }).text, '카페인 +236mg')
assert.equal(entryHighlight({ category: 'protein', proteinG: 20, caffeineMg: 50, sugarG: 0 }).text, '단백질 +20g')
assert.equal(entryHighlight({ category: 'coffee', proteinG: 2, caffeineMg: null, sugarG: 1 }).text, '단백질 +2g')
assert.equal(entryHighlight({ category: 'other', proteinG: 0, caffeineMg: 0, sugarG: null }).text, '당류 미입력')

// 카페 이름: 모든 제품이 서로 다른 이름이고, 리캡에서도 합쳐지지 않는다.
const drinks = PRODUCT_CATALOG.map(productToDrink)
assert.equal(new Set(drinks.map((d) => d.name)).size, drinks.length)
const lattes = drinks.filter((d) => d.name.includes('카페라떼 · HOT · 컵용량 591mL'))
assert.deepEqual(lattes.map((d) => d.brand), ['메가MGC커피', '컴포즈커피'])
assert.equal(frequentDrinks(lattes).length, 2)

// 이미 저장된 예전 이름에는 브랜드를 붙이고, 사용자가 바꾼 이름은 그대로 둔다.
const old = { ...lattes[0], name: '카페라떼 · HOT · 컵용량 591mL' }
assert.equal(normalizeDrink(old).name, lattes[0].name)
assert.equal(brandedName(lattes[0]), lattes[0].name)
assert.equal(brandedName({ ...old, name: '내 라떼' }), '내 라떼')
assert.equal(brandedName({ name: '두유' }), '두유')

assert.equal(PRODUCT_CATALOG.filter((item) => item.category === 'protein').length, 6)
assert.equal(addCatalogDrink([], PRODUCT_CATALOG.find((i) => i.id === 'namyang-takefit-max-250')).drinks[0].sugarG, null)
console.log('기록 시각·이름 테스트 통과')
