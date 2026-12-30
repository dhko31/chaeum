// 채움(가제) 핵심 계산 로직
// 화면과 분리된 순수 함수 모음: 어떤 프레임워크(React, React Native, 웹)에서도 그대로 가져다 쓸 수 있다.

import { scaleFact, validNutrientNumber } from './nutrientFact.js';
import { incompleteQuality, nutrientQuality, summarizeQuality } from './dataQuality.js';

// 1) 상수: 근거가 있는 기준값만 둔다.
const CAFFEINE_LIMIT_MG = { adult: 400, pregnant: 300 }; // 식약처 최대 일일섭취권고량
const CUTOFF_HOURS_BEFORE_BED = 9;                       // 커피 1잔 기준 취침 8.8시간 전 → 9시간으로 반올림
const SUGAR_LIMIT_G = 50;                                // 내부 참고값: WHO 유리당 10% 권고를 2,000kcal로 환산한 예시. 총당류 합계의 고정 상한이 아님
const AMERICANO_DEFAULT_MG = 132;                        // 브랜드를 모를 때 쓰는 추정치(250mL)
const DRINK_CATEGORIES = ['protein', 'soy', 'coffee', 'tea', 'convenience', 'energy', 'other'];
const RELIABILITY_LEVELS = ['official', 'label', 'public', 'secondary', 'estimated', 'user', 'unverified'];

// 2) 라벨 환산: 표시 기준(1병 또는 100mL)이 달라도 같은 단위로 맞춘다.
function proteinPer100ml(labelProteinG, labelBasisMl) {
  if (labelBasisMl <= 0) throw new Error('표시 기준 용량은 0보다 커야 합니다');
  return (labelProteinG / labelBasisMl) * 100;
}

// 실제로 마신 양 기준 단백질: 반 병만 마셨으면 절반만 더한다.
function proteinConsumed(labelProteinG, labelBasisMl, drankMl) {
  return (labelProteinG / labelBasisMl) * drankMl;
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

// 값이 없으면 미입력, 0이면 실제 0으로 둔다.
function knownNutrient(value) {
  return validNutrientNumber(value);
}

function positiveFinite(value) {
  return validNutrientNumber(value) && value > 0;
}

function parsePositiveMl(text) {
  if (typeof text !== 'string' && typeof text !== 'number') return null;
  if (typeof text === 'string' && !/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(text.trim())) return null;
  const value = Number(text);
  return positiveFinite(value) ? value : null;
}

// 미입력은 비율을 곱해도 미입력으로 남긴다.
function scaleNutrient(value, portion) {
  if (!knownNutrient(value) || !positiveFinite(portion)) return null;
  const scaled = value * portion;
  return knownNutrient(scaled) ? scaled : null;
}

function portionFromMl(servingMl, drankMl) {
  if (!positiveFinite(servingMl) || !positiveFinite(drankMl)) return null;
  const portion = drankMl / servingMl;
  return positiveFinite(portion) ? portion : null;
}

// 한 잔 기준 함량을 실제 섭취량으로 바꾼다. 이후 비교·미리보기가 이 결과만 읽는다.
function intakeFromDrink(drink, portion = 1) {
  const validPortion = positiveFinite(portion);
  return {
    name: drink.name,
    category: drink.category || 'other',
    portion: validPortion ? portion : null,
    servingMl: positiveFinite(drink.servingMl) ? drink.servingMl : null,
    drankMl: validPortion && positiveFinite(drink.servingMl) && positiveFinite(drink.servingMl * portion) ? drink.servingMl * portion : null,
    proteinG: validPortion ? scaleNutrient(drink.proteinG, portion) : null,
    caffeineMg: validPortion ? scaleNutrient(drink.caffeineMg, portion) : null,
    sugarG: !validPortion || drink.sugarG == null ? null : scaleNutrient(drink.sugarG, portion),
  };
}

// 입력량 자체가 유한하더라도 환산 결과가 JS 안전 숫자 범위를 넘으면 기록하지 않는다.
function canScaleIntake(drink, portion) {
  if (!positiveFinite(portion)) return false;
  if (positiveFinite(drink.servingMl) && !positiveFinite(drink.servingMl * portion)) return false;
  for (const key of ['proteinG', 'caffeineMg', 'sugarG']) {
    if (knownNutrient(drink[key]) && !knownNutrient(drink[key] * portion)) return false;
    const fact = drink.nutrientFacts?.[key];
    if (fact?.kind === 'lessThan' && !positiveFinite(fact.lessThan * portion)) return false;
  }
  return true;
}

function previewDailySummary(entries, drink, portion, profile, timeMin = 0) {
  const facts = drink.nutrientFacts
    ? Object.fromEntries(Object.entries(drink.nutrientFacts).map(([key, fact]) => [key, scaleFact(fact, portion)]))
    : null;
  return dailySummary([...entries, {
    ...intakeFromDrink(drink, portion), nutrientFacts: facts, nutrientSources: drink.nutrientSources,
    source: drink.source, sample: drink.sample, timeMin
  }], profile);
}

function nutrientDelta(left, right, leftFact, rightFact) {
  if (leftFact?.kind === 'notDetected' || rightFact?.kind === 'notDetected') {
    if (leftFact?.kind === 'notDetected' && rightFact?.kind === 'notDetected') {
      return { comparable: true, delta: 0, notDetected: true };
    }
    return { comparable: false, delta: null, notDetected: true };
  }
  if (!knownNutrient(left) || !knownNutrient(right)) return { comparable: false, delta: null };
  const delta = Number(right) - Number(left);
  return { comparable: true, delta, displayDelta: round1(delta) };
}

function formatCompareDelta(item, unit) {
  if (!item?.comparable) return null;
  if (item.notDetected) return '같음 · 불검출';
  if (item.delta === 0) return '같음';
  if (round1(item.delta) === 0) return '표시 정밀도 미만';
  const shown = item.displayDelta ?? round1(item.delta);
  return `${shown > 0 ? '+' : ''}${shown}${unit}`;
}

// 두 음료의 영양성분 차이. 미입력이 있으면 그 항목은 비교하지 않는다.
function compareDrinkNutrients(left, right, leftPortion = 1, rightPortion = 1) {
  const a = intakeFromDrink(left, leftPortion);
  const b = intakeFromDrink(right, rightPortion);
  return {
    left: a,
    right: b,
    protein: nutrientDelta(a.proteinG, b.proteinG, left.nutrientFacts?.proteinG, right.nutrientFacts?.proteinG),
    caffeine: nutrientDelta(a.caffeineMg, b.caffeineMg, left.nutrientFacts?.caffeineMg, right.nutrientFacts?.caffeineMg),
    sugar: nutrientDelta(a.sugarG, b.sugarG, left.nutrientFacts?.sugarG, right.nutrientFacts?.sugarG),
  };
}

// 두 음료를 같은 섭취량 기준으로 비교하고, 각각을 마신 뒤의 오늘 합계를 미리보기와 같은 방식으로 구한다.
function compareDrinkChoices(entries, left, right, leftPortion, rightPortion, profile) {
  return {
    current: dailySummary(entries, profile),
    nutrients: compareDrinkNutrients(left, right, leftPortion, rightPortion),
    leftExpected: previewDailySummary(entries, left, leftPortion, profile),
    rightExpected: previewDailySummary(entries, right, rightPortion, profile),
  };
}

// 같은 mL를 마신다고 보고 기존 섭취량 비교를 재사용한다. 용량이 없으면 비교하지 않는다.
function compareByVolume(left, right, volumeMl) {
  if (!positiveFinite(volumeMl)) {
    return { comparable: false, leftPortion: null, rightPortion: null, nutrients: null };
  }
  const leftPortion = portionFromMl(left.servingMl, volumeMl);
  const rightPortion = portionFromMl(right.servingMl, volumeMl);
  if (leftPortion == null || rightPortion == null || !canScaleIntake(left, leftPortion) || !canScaleIntake(right, rightPortion)) {
    return { comparable: false, leftPortion: null, rightPortion: null, nutrients: null };
  }
  return {
    comparable: true,
    leftPortion,
    rightPortion,
    nutrients: compareDrinkNutrients(left, right, leftPortion, rightPortion),
  };
}

function remainingIntake(summary, profile) {
  const proteinComplete = (summary.proteinMissingCount ?? 0) === 0 && !incompleteQuality(summary.quality?.proteinG);
  const caffeineComplete = (summary.caffeineMissingCount ?? 0) === 0 && !incompleteQuality(summary.quality?.caffeineMg);
  const sugarComplete = (summary.sugarMissingCount ?? 0) === 0 && !incompleteQuality(summary.quality?.sugarG);
  return {
    proteinToGoalG: profile.proteinGoalG && proteinComplete
      ? round1(Math.max(profile.proteinGoalG - summary.proteinG, 0))
      : null,
    caffeineRoomMg: caffeineComplete ? Math.max(summary.caffeineLimitMg - summary.caffeineMg, 0) : null,
    proteinComplete,
    caffeineComplete,
    sugarComplete,
  };
}

// 4) 하루 합계와 상태: 홈 화면 게이지 세 개가 이 결과만 읽는다.
function dailySummary(entries, profile) {
  const limit = Math.min(
    profile.pregnant ? CAFFEINE_LIMIT_MG.pregnant : CAFFEINE_LIMIT_MG.adult,
    profile.customLimitMg ?? Infinity // 사용자는 낮출 수만 있다
  );
  let protein = 0, caffeine = 0, late = 0, sugar = 0, sugarMissing = 0;
  let proteinMissing = 0, caffeineMissing = 0;
  for (const e of entries) {
    if (['missing', 'lessThan'].includes(nutrientQuality(e, 'proteinG'))) proteinMissing++;
    else if (nutrientQuality(e, 'proteinG') !== 'notDetected') protein += e.proteinG;
    if (['missing', 'lessThan'].includes(nutrientQuality(e, 'caffeineMg'))) caffeineMissing++;
    else if (nutrientQuality(e, 'caffeineMg') !== 'notDetected') caffeine += e.caffeineMg;
    // 당류를 적지 않은 음료는 0g으로 치지 않고 몇 잔인지 따로 센다.
    if (['missing', 'lessThan'].includes(nutrientQuality(e, 'sugarG'))) sugarMissing++;
    else if (nutrientQuality(e, 'sugarG') !== 'notDetected') sugar += e.sugarG;
    if (knownNutrient(e?.caffeineMg) && e.caffeineMg > 0 && profile.timeAlerts && profile.bedtimeMin != null && Number.isInteger(e.timeMin) && e.timeMin >= 0 && e.timeMin < 1440 && isLateCaffeine(e.timeMin, profile.bedtimeMin)) late++;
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
    sugarMissingCount: sugarMissing,
    proteinMissingCount: proteinMissing,
    caffeineMissingCount: caffeineMissing,
    quality: summarizeQuality(entries)
  };
}

// 나란히 볼 막대의 공통 눈금. 두 음료의 예상 합계와 기준값 중 가장 큰 값을 100%로 둔다.
function sharedScale(...values) {
  return Math.max(1, ...values.filter((v) => Number.isFinite(v)));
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
  DRINK_CATEGORIES, RELIABILITY_LEVELS,
  proteinPer100ml, proteinConsumed, pricePerProteinGram,
  cutoffMinutes, isLateCaffeine, dailySummary, fmtTime,
  knownNutrient, scaleNutrient, portionFromMl, parsePositiveMl, intakeFromDrink, canScaleIntake,
  previewDailySummary, compareDrinkNutrients, compareDrinkChoices, compareByVolume, remainingIntake,
  formatCompareDelta, sharedScale
};
