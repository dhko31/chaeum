import assert from 'node:assert/strict'
import { dailySummary, previewDailySummary, remainingIntake, compareDrinkChoices } from './chaeum_core.js'
import { buildRecap } from './recap.js'
import { nutrientQuality, qualityNotice, summarizeQuality } from './dataQuality.js'

const date = '2026-12-30'
const official = { name: '공식', date, proteinG: 9, caffeineMg: 100, sugarG: 2, source: { reliability: 'official' } }
const manual = { name: '직접', date, proteinG: 5, caffeineMg: 20, sugarG: 1, source: { reliability: 'user' } }
const example = { name: '예시', date, proteinG: 0, caffeineMg: 132, sugarG: 0, sample: true, source: { reliability: 'estimated' } }
const old = { name: '옛 기록', date, proteinG: 3, caffeineMg: 10, sugarG: 0 }
const absent = { name: '미확인', date, caffeineMg: null, proteinG: null, sugarG: null }
const nondetect = { ...official, caffeineMg: 0, nutrientFacts: { caffeineMg: { kind: 'notDetected', value: 0, unit: 'mg' } } }
const less = { ...official, proteinG: null, nutrientFacts: { proteinG: { kind: 'lessThan', lessThan: 1, unit: 'g' } } }
const profile = { proteinGoalG: 40 }
const mixed = [official, manual, example, old, absent, nondetect, less]
const sum = dailySummary(mixed, profile)
assert.equal(sum.caffeineMg, 362)
assert.equal(sum.quality.caffeineMg.estimated.amount, 132)
assert.equal(sum.quality.caffeineMg.official.amount, 200)
assert.equal(sum.quality.caffeineMg.user.amount, 20)
assert.equal(sum.quality.caffeineMg.unverified.amount, 10)
assert.equal(sum.quality.caffeineMg.notDetected.count, 1)
assert.equal(sum.quality.caffeineMg.missing.count, 1)
assert.equal(sum.quality.proteinG.lessThan.count, 1)
assert.equal(remainingIntake(sum, profile).caffeineRoomMg, null)
assert.equal(remainingIntake(sum, profile).proteinToGoalG, null)
assert.equal(remainingIntake(dailySummary([official, manual], profile), profile).caffeineRoomMg, 280)
assert.equal(remainingIntake(dailySummary([nondetect], profile), profile).caffeineRoomMg, null)
assert.equal(remainingIntake(dailySummary([example], profile), profile).caffeineRoomMg, null)
assert.equal(nutrientQuality({...example, nutrientSources: { caffeineMg: { reliability: 'user' } }}, 'caffeineMg'), 'user')
const before = JSON.stringify(mixed)
const preview = previewDailySummary(mixed, example, 0.5, profile)
assert.equal(preview.quality.caffeineMg.estimated.amount, 198)
assert.equal(previewDailySummary([], nondetect, 1, profile).quality.caffeineMg.notDetected.count, 1)
assert.equal(previewDailySummary([], less, 1, profile).quality.proteinG.lessThan.count, 1)
const choices = compareDrinkChoices([official], example, manual, 1, 1, profile)
assert.equal(choices.leftExpected.quality.caffeineMg.estimated.count, 1)
assert.equal(choices.rightExpected.quality.caffeineMg.user.count, 1)
assert.deepEqual(buildRecap(mixed, { today: date }).totals.quality, summarizeQuality(mixed))
assert.equal(JSON.stringify(mixed), before)
assert.equal(qualityNotice(summarizeQuality([official, manual])), '')
assert.equal(qualityNotice(summarizeQuality([])), '')
assert.equal(qualityNotice(summarizeQuality([example])), '예시·추정 값이 포함된 합계예요.')
assert.ok(qualityNotice(summarizeQuality([nondetect])).includes('합계에서 빠졌어요'))
console.log('출처·영양정보 품질 분류 테스트 통과')
