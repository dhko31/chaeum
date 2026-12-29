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

console.log('모든 테스트 통과');
