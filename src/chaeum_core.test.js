// 실행(chaeum 폴더에서): node src/chaeum_core.test.js
import assert from 'node:assert';
import * as c from './chaeum_core.js';

// 라벨 환산
assert.strictEqual(c.proteinPer100ml(20, 250), 8);      // 250mL에 20g → 100mL당 8g
assert.strictEqual(c.proteinConsumed(20, 250, 125), 10); // 반 병만 마시면 10g
assert.strictEqual(c.pricePerProteinGram(2500, 20), 125);
assert.strictEqual(c.pricePerProteinGram(1500, 0), null);

// 컷오프: 자정 취침 → 오후 3시, 오전 1시 취침 → 오후 4시
assert.strictEqual(c.fmtTime(c.cutoffMinutes(0)), '오후 3:00');
assert.strictEqual(c.fmtTime(c.cutoffMinutes(60)), '오후 4:00');
assert.strictEqual(c.fmtTime(c.cutoffMinutes(23 * 60)), '오후 2:00');

// 늦은 카페인 판단 (자정 취침)
assert.strictEqual(c.isLateCaffeine(8 * 60 + 40, 0), false);  // 오전 8:40
assert.strictEqual(c.isLateCaffeine(16 * 60 + 50, 0), true);  // 오후 4:50
assert.strictEqual(c.isLateCaffeine(15 * 60, 0), true);       // 정확히 컷오프부터 늦은 섭취

// 하루 합계
const entries = [
  { timeMin: 8 * 60 + 40, caffeineMg: 150 },
  { timeMin: 13 * 60 + 10, proteinG: 20 },
  { timeMin: 16 * 60 + 50, caffeineMg: 160 }
];
const s = c.dailySummary(entries, { bedtimeMin: 0, proteinGoalG: 90, timeAlerts: true });
assert.deepStrictEqual(
  [s.proteinG, s.caffeineMg, s.caffeineLimitMg, s.overLimit, s.lateCaffeineCount],
  [20, 310, 400, false, 1]
);
// 임신 중이면 상한 300mg, 사용자가 더 높게 설정해도 올라가지 않음
const p = c.dailySummary(entries, { bedtimeMin: 0, pregnant: true, customLimitMg: 500, timeAlerts: false });
assert.deepStrictEqual([p.caffeineLimitMg, p.overLimit, p.lateCaffeineCount], [300, true, 0]);

// 비율은 반올림하지 않는다: 310/400 = 0.775, 상한을 1mg만 넘어도 1보다 크다
assert.strictEqual(s.caffeineRatio, 0.775);
const over = c.dailySummary([{ timeMin: 540, caffeineMg: 401 }], { bedtimeMin: 0 });
assert.ok(over.caffeineRatio > 1 && over.overLimit);

// 당류: 0g은 0g으로, 안 적은 음료는 '미입력'으로 따로 센다
const g = c.dailySummary([{ timeMin: 540, sugarG: 25 }, { timeMin: 600, sugarG: 0 }, { timeMin: 660 }], { bedtimeMin: 0 });
assert.deepStrictEqual([g.sugarG, g.sugarRatio, g.sugarMissingCount, g.sugarOver], [25, 0.5, 1, false]);
assert.ok(c.dailySummary([{ timeMin: 540, sugarG: 50.1 }], { bedtimeMin: 0 }).sugarOver);

// 미입력과 실제 0
assert.strictEqual(c.scaleNutrient(null, 0.5), null);
assert.strictEqual(c.scaleNutrient(0, 0.5), 0);
assert.strictEqual(c.scaleNutrient(9, 0.5), 4.5);
assert.strictEqual(c.portionFromMl(250, 125), 0.5);

const americano = { name: '아메리카노', proteinG: 0, sugarG: 0, caffeineMg: 132, servingMl: 250 };
const half = c.intakeFromDrink(americano, 0.5);
assert.deepStrictEqual([half.proteinG, half.sugarG, half.caffeineMg, half.drankMl], [0, 0, 66, 125]);

const unknownSugar = c.intakeFromDrink({ name: '수제', proteinG: 5, sugarG: null, caffeineMg: 50 }, 2);
assert.strictEqual(unknownSugar.sugarG, null);
assert.strictEqual(unknownSugar.proteinG, 10);

const preview = c.previewDailySummary(
  [{ timeMin: 540, proteinG: 20, sugarG: 3, caffeineMg: 0 }],
  { name: '두유', proteinG: 9, sugarG: 5, caffeineMg: 0 },
  2,
  { bedtimeMin: 0, proteinGoalG: 65 }
);
assert.deepStrictEqual([preview.proteinG, preview.sugarG, preview.caffeineMg], [38, 13, 0]);

const compared = c.compareDrinkNutrients(
  { name: '두유', proteinG: 9, sugarG: 5, caffeineMg: 0 },
  { name: '라떼', proteinG: 5, sugarG: null, caffeineMg: 50 }
);
assert.deepStrictEqual(compared.protein, { comparable: true, delta: -4, displayDelta: -4 });
assert.deepStrictEqual(compared.sugar, { comparable: false, delta: null });

const userSource = { reliability: 'user' };
const sourcedPreview = c.previewDailySummary(
  [{ proteinG: 20, caffeineMg: 0, sugarG: 3, source: userSource }],
  { name: '두유', proteinG: 9, caffeineMg: 0, sugarG: 5, source: userSource }, 2, { proteinGoalG: 65 }
);
const remain = c.remainingIntake(sourcedPreview, { proteinGoalG: 65 });
assert.equal(c.remainingIntake(preview, { proteinGoalG: 65 }).caffeineRoomMg, null);
assert.deepStrictEqual([remain.proteinToGoalG, remain.caffeineRoomMg], [27, 400]);
assert.strictEqual(remain.caffeineComplete, true);
const incompleteRemain = c.remainingIntake(
  c.dailySummary([{ timeMin: 540, proteinG: 20, sugarG: 3, caffeineMg: null }], { bedtimeMin: 0, proteinGoalG: 65 }),
  { proteinGoalG: 65 }
);
assert.strictEqual(incompleteRemain.caffeineRoomMg, null);
assert.strictEqual(incompleteRemain.caffeineComplete, false);

const missing = c.dailySummary([{ timeMin: 540, proteinG: null, caffeineMg: 0, sugarG: 0 }], { bedtimeMin: 0 });
assert.deepStrictEqual([missing.proteinMissingCount, missing.caffeineMissingCount, missing.sugarMissingCount], [1, 0, 0]);

// 실제 섭취량: mL와 잔 비율이 같은 기준으로 환산된다
const soy = { name: '고단백 두유', proteinG: 9, sugarG: 5, caffeineMg: 0, servingMl: 190 };
assert.strictEqual(c.portionFromMl(190, 95), 0.5);
assert.deepStrictEqual(
  [c.intakeFromDrink(soy, 0.5).proteinG, c.intakeFromDrink(soy, 0.5).drankMl],
  [4.5, 95]
);
assert.deepStrictEqual(
  [c.intakeFromDrink(soy, 2).proteinG, c.intakeFromDrink(soy, 2).sugarG, c.intakeFromDrink(soy, 2).drankMl],
  [18, 10, 380]
);
const customMl = c.intakeFromDrink(americano, c.portionFromMl(250, 80));
assert.deepStrictEqual([customMl.caffeineMg, customMl.drankMl, customMl.proteinG, customMl.sugarG], [42.24, 80, 0, 0]);
assert.strictEqual(c.portionFromMl(0, 80), null);
assert.strictEqual(c.portionFromMl(250, 0), null);
assert.strictEqual(c.portionFromMl(250, -10), null);
assert.strictEqual(c.portionFromMl(250, Infinity), null);
assert.strictEqual(c.portionFromMl(250, NaN), null);
assert.strictEqual(c.parsePositiveMl(''), null);
assert.strictEqual(c.parsePositiveMl('0'), null);
assert.strictEqual(c.intakeFromDrink(americano, Infinity).caffeineMg, null);

// 미입력은 비율을 곱해도 미입력이고, 0은 0으로 남는다
const unknown = c.intakeFromDrink({ name: '수제라떼', proteinG: 5, sugarG: null, caffeineMg: null, servingMl: 300 }, 0.5);
assert.deepStrictEqual([unknown.proteinG, unknown.sugarG, unknown.caffeineMg, unknown.drankMl], [2.5, null, null, 150]);
const missingPreview = c.previewDailySummary(
  [{ timeMin: 540, proteinG: 20, sugarG: 3, caffeineMg: 0 }],
  { name: '수제라떼', proteinG: 5, sugarG: null, caffeineMg: 0 },
  1,
  { bedtimeMin: 0, proteinGoalG: 65 }
);
assert.deepStrictEqual(
  [missingPreview.proteinG, missingPreview.sugarG, missingPreview.caffeineMg, missingPreview.sugarMissingCount],
  [25, 3, 0, 1]
);
assert.strictEqual(c.dailySummary([{ timeMin: 540, proteinG: 0, caffeineMg: 0, sugarG: 0 }], { bedtimeMin: 0 }).proteinG, 0);

// 미리보기와 비교는 기존 기록과 음료 원본을 바꾸지 않는다
const frozenEntries = Object.freeze([
  Object.freeze({ timeMin: 540, proteinG: 20, sugarG: 3, caffeineMg: 0 }),
]);
const frozenDrink = Object.freeze({ name: '두유', proteinG: 9, sugarG: 5, caffeineMg: 0, servingMl: 190 });
const frozenCopy = JSON.stringify({ entries: frozenEntries, drink: frozenDrink });
c.intakeFromDrink(frozenDrink, 2);
c.previewDailySummary(frozenEntries, frozenDrink, 2, { bedtimeMin: 0, proteinGoalG: 65 });
c.compareDrinkNutrients(frozenDrink, americano, 1, 0.5);
assert.strictEqual(JSON.stringify({ entries: frozenEntries, drink: frozenDrink }), frozenCopy);
assert.strictEqual(frozenEntries.length, 1);
assert.strictEqual(frozenEntries[0].proteinG, 20);

// 음료 비교: 미리보기와 같은 계산을 쓰고, 미입력은 비교하지 않는다
const today = [{ timeMin: 540, proteinG: 20, sugarG: 3, caffeineMg: 0 }];
const choice = c.compareDrinkChoices(
  today,
  soy,
  { name: '수제라떼', proteinG: 5, sugarG: null, caffeineMg: 50, servingMl: 300 },
  1,
  0.5,
  { bedtimeMin: 0, proteinGoalG: 65 }
);
assert.deepStrictEqual(
  [choice.nutrients.left.proteinG, choice.nutrients.right.proteinG, choice.nutrients.right.drankMl],
  [9, 2.5, 150]
);
assert.deepStrictEqual(choice.nutrients.protein, { comparable: true, delta: -6.5, displayDelta: -6.5 });
assert.deepStrictEqual(choice.nutrients.sugar, { comparable: false, delta: null });
assert.deepStrictEqual(
  [choice.leftExpected.proteinG, choice.leftExpected.sugarG, choice.rightExpected.proteinG, choice.rightExpected.sugarMissingCount],
  [29, 8, 22.5, 1]
);
assert.deepStrictEqual(
  [choice.leftExpected.proteinG, choice.leftExpected.sugarG],
  [c.previewDailySummary(today, soy, 1, { bedtimeMin: 0, proteinGoalG: 65 }).proteinG,
    c.previewDailySummary(today, soy, 1, { bedtimeMin: 0, proteinGoalG: 65 }).sugarG]
);
const frozenToday = Object.freeze([Object.freeze({ timeMin: 540, proteinG: 20, sugarG: 3, caffeineMg: 0 })]);
const frozenTodayCopy = JSON.stringify(frozenToday);
c.compareDrinkChoices(frozenToday, soy, americano, 1, 1, { bedtimeMin: 0, proteinGoalG: 65 });
assert.strictEqual(JSON.stringify(frozenToday), frozenTodayCopy);

// 같은 음료의 서로 다른 섭취량도 같은 계산으로 비교한다
const sameDrink = c.compareDrinkChoices(today, soy, soy, 0.5, 2, { bedtimeMin: 0, proteinGoalG: 65 });
assert.deepStrictEqual(
  [sameDrink.nutrients.left.proteinG, sameDrink.nutrients.right.proteinG, sameDrink.nutrients.protein.delta],
  [4.5, 18, 13.5]
);
assert.deepStrictEqual(
  [sameDrink.leftExpected.proteinG, sameDrink.rightExpected.proteinG],
  [24.5, 38]
);

// 용량이 없으면 mL 환산을 하지 않고, 실제 0과 미입력을 구분한다
assert.strictEqual(c.portionFromMl(null, 120), null);
const zeroVsMissing = c.compareDrinkNutrients(
  { name: '아메리카노', proteinG: 0, sugarG: 0, caffeineMg: 132 },
  { name: '수제', proteinG: 0, sugarG: null, caffeineMg: 0 }
);
assert.deepStrictEqual(zeroVsMissing.protein, { comparable: true, delta: 0, displayDelta: 0 });
assert.deepStrictEqual(zeroVsMissing.sugar, { comparable: false, delta: null });
assert.deepStrictEqual(zeroVsMissing.caffeine, { comparable: true, delta: -132, displayDelta: -132 });

// 동일 용량 비교는 기존 섭취량 계산을 재사용한다
const large = { name: '대용량', proteinG: 9.5, sugarG: 2, caffeineMg: 0, servingMl: 200 };
const small = { name: '소용량', proteinG: 9, sugarG: 1.8, caffeineMg: 0, servingMl: 190 };
const sameVolume = c.compareByVolume(small, large, 100);
assert.strictEqual(sameVolume.comparable, true);
assert.deepStrictEqual(
  [sameVolume.nutrients.left.drankMl, sameVolume.nutrients.right.drankMl],
  [100, 100]
);
assert.ok(Math.abs(sameVolume.nutrients.left.proteinG - (9 / 190) * 100) < 1e-10);
assert.ok(Math.abs(sameVolume.nutrients.right.proteinG - 4.75) < 1e-10);
assert.ok(Math.abs(sameVolume.nutrients.protein.delta - (4.75 - (9 / 190) * 100)) < 1e-10);
assert.strictEqual(sameVolume.nutrients.protein.displayDelta, 0);
assert.strictEqual(c.formatCompareDelta(sameVolume.nutrients.protein, 'g'), '표시 정밀도 미만');
assert.notStrictEqual(sameVolume.nutrients.protein.delta, 0);
assert.strictEqual(c.compareByVolume({ name: '용량없음', proteinG: 1 }, large, 100).comparable, false);
assert.strictEqual(c.compareByVolume(small, large, 0).comparable, false);
assert.strictEqual(c.compareByVolume(small, large, null).comparable, false);
assert.strictEqual(c.parsePositiveMl(''), null);

// 공통 눈금: 20g과 9g을 같은 눈금에 놓으면 9g 막대는 45%다
assert.strictEqual(c.sharedScale(20, 9, undefined, null), 20);
assert.strictEqual(c.sharedScale(132, 80, 400), 400);
assert.strictEqual(c.sharedScale(0, 0), 1);

// 유한한 수라도 환산이 안전하지 않으면 저장하거나 0으로 치지 않는다.
assert.equal(c.parsePositiveMl('1e309'), null);
assert.equal(c.parsePositiveMl('1e30'), null);
assert.equal(c.parsePositiveMl('0x10'), null);
assert.equal(c.parsePositiveMl(true), null);
assert.equal(c.parsePositiveMl('0.5'), 0.5);
assert.equal(c.portionFromMl(Number.MIN_VALUE, 1), null);
assert.equal(c.canScaleIntake({ servingMl: 100, caffeineMg: Number.MAX_SAFE_INTEGER }, 2), false);
assert.equal(c.canScaleIntake({ servingMl: 100, caffeineMg: 80 }, 2), true);
assert.equal(c.scaleNutrient(-1, 1), null);
assert.equal(c.scaleNutrient('5', 1), null);
assert.equal(c.dailySummary([{ proteinG: '9' }, { proteinG: 5 }, { proteinG: -20 }], {}).proteinG, 5);
assert.equal(c.dailySummary([{ proteinG: '9' }, { proteinG: 5 }, { proteinG: -20 }], {}).proteinMissingCount, 2);
console.log('모든 테스트 통과');
