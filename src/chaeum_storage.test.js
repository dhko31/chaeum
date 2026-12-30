import assert from 'node:assert/strict'
import { DRINKS_KEY, ENTRIES_KEY, PROFILE_KEY, loadDrinks, loadEntries, loadProfile, recoveryKey, saveList, storageStatus } from './chaeum_storage.js'
import { PRODUCT_CATALOG, productToDrink } from './productCatalog.js'
import { dailySummary, intakeFromDrink } from './chaeum_core.js'
import { scaleFact } from './nutrientFact.js'

const backing = new Map()
let failBackup = false
globalThis.localStorage = {
  getItem: (key) => backing.get(key) ?? null,
  setItem: (key, value) => {
    if (failBackup && key.endsWith('.recovery')) throw new Error('quota')
    backing.set(key, String(value))
  },
}
assert.equal(loadDrinks().length, 4)
assert.equal(storageStatus().damaged, false)
assert.deepEqual(loadEntries(), [])
const old = { id: 'legacy', date: '2026-12-30', name: '두유', proteinG: 9, caffeineMg: 0, sugarG: 0, timeMin: 120 }
const storedOld = JSON.stringify([old])
backing.set(ENTRIES_KEY, storedOld)
assert.deepEqual(loadEntries(), [old])
assert.equal(backing.get(ENTRIES_KEY), storedOld)
assert.equal(storageStatus().damaged, false)
assert.equal(dailySummary(loadEntries(), {}).proteinG, 9)
assert.equal(dailySummary(loadEntries(), {}).quality.proteinG.unverified.count, 1)
assert.equal(backing.has(recoveryKey(ENTRIES_KEY)), false)

// 카탈로그 모든 제품이 손상 취급되지 않고 저장 후 같은 수치·표시를 가진다.
const drinks = PRODUCT_CATALOG.map(productToDrink)
assert.equal(drinks.length, PRODUCT_CATALOG.length)
assert.ok(drinks.length >= 41)
backing.set(DRINKS_KEY, JSON.stringify(drinks))
assert.equal(storageStatus().damaged, false)
const loaded = loadDrinks()
assert.equal(loaded.length, drinks.length)
for (let i = 0; i < drinks.length; i++) {
  for (const key of ['proteinG', 'caffeineMg', 'sugarG']) {
    assert.equal(loaded[i][key], drinks[i][key])
    assert.equal(loaded[i].nutrientFacts[key].kind, drinks[i].nutrientFacts[key].kind)
  }
}
const snapshots = drinks.map((drink, i) => {
  const intake = intakeFromDrink(drink, 0.5)
  return {
    id: String(i), date: old.date, timeMin: i, ...intake,
    nutrientFacts: Object.fromEntries(Object.entries(drink.nutrientFacts).map(([key, fact]) => [key, scaleFact(fact, 0.5)])),
    source: drink.source, nutrientSources: drink.nutrientSources,
  }
})
backing.set(ENTRIES_KEY, JSON.stringify(snapshots))
assert.deepEqual(loadEntries(), snapshots)
assert.equal(storageStatus().damaged, false)

// 손상된 일부 레코드만 제외/복구. 읽기만으로 원본은 바뀌지 않는다.
const bad = JSON.stringify([old, null, 2, { ...old, id: 'bad-date', date: '2026-02-30' }, { ...old, id: 'string', proteinG: '5.5', caffeineMg: -2, sugarG: '', timeMin: 9999 }])
backing.set(ENTRIES_KEY, bad)
const recovered = loadEntries()
assert.deepEqual(recovered[0], old)
assert.equal(recovered.length, 2)
assert.equal(recovered[1].proteinG, 5.5)
assert.equal(recovered[1].caffeineMg, null)
assert.equal(recovered[1].sugarG, null)
assert.equal(recovered[1].timeMin, null)
assert.equal(dailySummary(recovered, {}).proteinG, 14.5)
assert.equal(storageStatus().damaged, true)
assert.equal(backing.get(ENTRIES_KEY), bad)
failBackup = true
assert.equal(saveList(ENTRIES_KEY, recovered), false)
assert.equal(backing.get(ENTRIES_KEY), bad)
failBackup = false
assert.equal(saveList(ENTRIES_KEY, recovered), true)
assert.equal(backing.get(recoveryKey(ENTRIES_KEY)), bad)
assert.deepEqual(loadEntries(), recovered)
assert.equal(storageStatus().backedUp, true)
assert.equal(storageStatus().damaged, false)

// 다른 손상 원본이 생겼으면 기존 복구본을 덮지 않는다.
backing.set(ENTRIES_KEY, 'broken json')
assert.equal(saveList(ENTRIES_KEY, []), false)
assert.equal(backing.get(ENTRIES_KEY), 'broken json')
assert.equal(backing.get(recoveryKey(ENTRIES_KEY)), bad)
backing.set(DRINKS_KEY, JSON.stringify([null, { id: 'custom', name: '직접 입력', proteinG: 3, sugarG: 0 }]))
assert.equal(loadDrinks().length, 1)
assert.equal(loadDrinks()[0].sugarG, 0)
backing.set(PROFILE_KEY, 'null')
assert.equal(loadProfile().bedtimeMin, null)
assert.equal(storageStatus().damaged, true)
console.log('저장 호환성·부분 손상·복구 보존 테스트 통과')
