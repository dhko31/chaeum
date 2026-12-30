import assert from 'node:assert'
import { dailySummary } from './chaeum_core.js'
import { EMPTY_PROFILE, formFromProfile, limitName, normalizeProfile, profileFromForm } from './profile.js'

// 저장된 것이 없거나 깨져 있으면 아무 목표도 가정하지 않는다.
assert.deepStrictEqual(normalizeProfile(null), EMPTY_PROFILE)
assert.deepStrictEqual(normalizeProfile({ proteinGoalG: '40', bedtimeMin: 9999, customLimitMg: -1 }), EMPTY_PROFILE)

const form = { protein: '40', limit: '200', bedtime: '00:00', pregnant: false }
const { profile } = profileFromForm(form)
assert.deepStrictEqual(profile, { proteinGoalG: 40, customLimitMg: 200, bedtimeMin: 0, pregnant: false, timeAlerts: true })
assert.deepStrictEqual(formFromProfile(profile), form)
assert.strictEqual(limitName(profile), '설정한 상한')

// 카페인 상한은 공식 권고량보다 높일 수 없다. 임산부 기준이면 300mg까지다.
assert.ok(profileFromForm({ ...form, limit: '401' }).error)
assert.ok(profileFromForm({ ...form, limit: '350', pregnant: true }).error)
assert.ok(profileFromForm({ ...form, limit: '0' }).error)
assert.ok(profileFromForm({ ...form, protein: '많이' }).error)
assert.deepStrictEqual(profileFromForm({ protein: '', limit: '', bedtime: '', pregnant: false }).profile, EMPTY_PROFILE)

// 설정이 하루 합계에 실제로 반영된다.
const day = dailySummary([{ timeMin: 16 * 60, proteinG: 20, caffeineMg: 210, sugarG: 0 }], profile)
assert.deepStrictEqual([day.proteinRatio, day.caffeineLimitMg, day.overLimit, day.lateCaffeineCount], [0.5, 200, true, 1])

for (const bedtime of ['12:99', '24:00', '23:60', '12:34oops', '1:02']) {
  assert.ok(profileFromForm({ ...form, bedtime }).error)
}
assert.equal(profileFromForm({ ...form, bedtime: '23:59' }).profile.bedtimeMin, 1439)
console.log('개인 설정 테스트 통과')
