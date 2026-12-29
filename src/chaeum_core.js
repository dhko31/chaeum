// 채움(가제) 핵심 계산 로직
// 화면과 분리된 순수 함수 모음: 어떤 프레임워크(React, React Native, 웹)에서도 그대로 가져다 쓸 수 있다.

// 1) 상수: 근거가 있는 기준값만 둔다.
const CAFFEINE_LIMIT_MG = { adult: 400, pregnant: 300 }; // 식약처 최대 일일섭취권고량
const CUTOFF_HOURS_BEFORE_BED = 9;                       // 커피 1잔 기준 취침 8.8시간 전 → 9시간으로 반올림
const SUGAR_LIMIT_G = 50;                                // WHO 권고: 총열량의 10% 미만 (2,000kcal 기준 50g)
const AMERICANO_DEFAULT_MG = 132;                        // 브랜드를 모를 때 쓰는 추정치(250mL)

// 2) 라벨 환산: 표시 기준(1병 또는 100mL)이 달라도 같은 단위로 맞춘다.
function proteinPer100ml(labelProteinG, labelBasisMl) {
  if (labelBasisMl <= 0) throw new Error('표시 기준 용량은 0보다 커야 합니다');
  return round1((labelProteinG / labelBasisMl) * 100);
}

// 실제로 마신 양 기준 단백질: 반 병만 마셨으면 절반만 더한다.
function proteinConsumed(labelProteinG, labelBasisMl, drankMl) {
  return round1((labelProteinG / labelBasisMl) * drankMl);
}

// 단백질 1g당 가격: '고단백' 문구와 실제 가성비를 구분한다.
function pricePerProteinGram(priceWon, proteinPerBottleG) {
  if (proteinPerBottleG <= 0) return null; // 단백질이 없으면 비교 대상이 아님
  return Math.round(priceWon / proteinPerBottleG);
}

// 3) 카페인 컷오프: 취침 시각(분 단위, 0~1439)에서 9시간을 뺀다. 자정을 넘는 경우도 처리.
function cutoffMinutes(bedtimeMin) {
  return mod(bedtimeMin - CUTOFF_HOURS_BEFORE_BED * 60, 1440);
}

// 섭취 시각이 컷오프 이후이면서 취침 전인지 판단 (늦은 카페인)
function isLateCaffeine(intakeMin, bedtimeMin) {
  const cutoff = cutoffMinutes(bedtimeMin);
  // 컷오프 → 취침까지의 구간 길이 안에 들어오면 늦은 섭취
  const sinceCutoff = mod(intakeMin - cutoff, 1440);
  return sinceCutoff < CUTOFF_HOURS_BEFORE_BED * 60;
}

// 4) 하루 합계와 상태: 홈 화면 게이지 세 개가 이 결과만 읽는다.
function dailySummary(entries, profile) {
  const limit = Math.min(
    profile.pregnant ? CAFFEINE_LIMIT_MG.pregnant : CAFFEINE_LIMIT_MG.adult,
    profile.customLimitMg ?? Infinity // 사용자는 낮출 수만 있다
  );
  let protein = 0, caffeine = 0, late = 0, sugar = 0, sugarMissing = 0;
  for (const e of entries) {
    protein += e.proteinG || 0;
    caffeine += e.caffeineMg || 0;
    // 당류를 적지 않은 음료는 0g으로 치지 않고 몇 잔인지 따로 센다.
    if (e.sugarG == null) sugarMissing++;
    else sugar += e.sugarG;
    if ((e.caffeineMg || 0) > 0 && profile.timeAlerts && isLateCaffeine(e.timeMin, profile.bedtimeMin)) late++;
  }
  return {
    proteinG: round1(protein),
    proteinRatio: profile.proteinGoalG ? protein / profile.proteinGoalG : null,
    caffeineMg: Math.round(caffeine),
    caffeineRatio: caffeine / limit,
    caffeineLimitMg: limit,
    overLimit: caffeine > limit,
    lateCaffeineCount: late,
    sugarG: round1(sugar),
    sugarRatio: sugar / SUGAR_LIMIT_G,
    sugarLimitG: SUGAR_LIMIT_G,
    sugarOver: sugar > SUGAR_LIMIT_G,
    sugarMissingCount: sugarMissing
  };
}

// 보조 함수
function round1(x) { return Math.round(x * 10) / 10; }
function mod(a, n) { return ((a % n) + n) % n; }
function fmtTime(min) {
  const h = Math.floor(min / 60), m = min % 60;
  return `${h < 12 ? '오전' : '오후'} ${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')}`;
}

export {
  CAFFEINE_LIMIT_MG, AMERICANO_DEFAULT_MG, SUGAR_LIMIT_G,
  proteinPer100ml, proteinConsumed, pricePerProteinGram,
  cutoffMinutes, isLateCaffeine, dailySummary, fmtTime
};
