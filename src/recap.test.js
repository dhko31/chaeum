import assert from 'node:assert/strict'
import { buildRecap, periodDateKeys, shiftDateKey, summarizeEntries } from './recap.js'

const today = '2026-12-30'
assert.deepEqual(periodDateKeys(today, 7), [
  '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30',
])
assert.equal(shiftDateKey('2026-01-01', -1), '2025-12-31')
assert.equal(periodDateKeys(today, 30)[0], '2026-12-01')
assert.equal(periodDateKeys(today, 30).length, 30)

const empty = summarizeEntries([])
assert.equal(empty.recorded, false)
assert.equal(empty.proteinG, null)
assert.equal(empty.caffeineMg, null)
assert.equal(empty.sugarG, null)

const entries = [
  { id: '1', date: '2026-12-30', name: '두유', timeMin: 400, proteinG: 9, caffeineMg: null, sugarG: 1.8, nutrientFacts: { caffeineMg: { kind: 'missing' } } },
  { id: '2', date: '2026-12-29', name: '두유', timeMin: 500, proteinG: 9, caffeineMg: 0, sugarG: 1.8 },
  { id: '3', date: '2026-12-20', name: '커피', timeMin: 600, proteinG: 1, caffeineMg: 80, sugarG: 0 },
  { id: '4', date: '2026-12-23', name: '경계', timeMin: 10, proteinG: 2, caffeineMg: 10, sugarG: 1 },
]

const recap7 = buildRecap(entries, { today, days: 7 })
assert.equal(recap7.daySummaries.find((day) => day.date === '2026-12-28').recorded, false)
assert.equal(recap7.daySummaries.find((day) => day.date === '2026-12-28').proteinG, null)
assert.equal(recap7.totals.proteinG, 18)
assert.equal(recap7.totals.caffeineMissing, 1)
assert.equal(buildRecap([
  { id: 'm', date: '2026-12-30', name: '미확인만', proteinG: 9, caffeineMg: null, sugarG: 1.8 },
], { today, days: 7 }).daySummaries.find((day) => day.date === '2026-12-30').caffeineMg, null)
assert.equal(recap7.totals.sugarG, 3.6)
assert.equal(recap7.frequent[0].name, '두유')
assert.equal(recap7.frequent[0].count, 2)
assert.equal(recap7.entries.some((entry) => entry.date === '2026-12-23'), false)
assert.equal(recap7.entries.some((entry) => entry.id === '3'), false)

const recap30 = buildRecap(entries, { today, days: 30 })
assert.equal(recap30.entries.some((entry) => entry.id === '3'), true)
assert.equal(recap30.entries.some((entry) => entry.id === '4'), true)

const editedDrink = { id: 'soy', name: '두유', proteinG: 20 }
assert.equal(editedDrink.proteinG, 20)
assert.equal(recap7.daySummaries.find((day) => day.date === '2026-12-30').proteinG, 9)

console.log('recap tests passed')
