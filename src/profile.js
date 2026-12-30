import { CAFFEINE_LIMIT_MG } from './chaeum_core.js'

// 개인 설정. 정하지 않은 값은 null로 두고 임의로 가정하지 않는다.
export const EMPTY_PROFILE = { proteinGoalG: null, customLimitMg: null, bedtimeMin: null, pregnant: false, timeAlerts: false }

const blank = (text) => text == null || String(text).trim() === ''
const between = (n, min, max) => typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max

export function officialLimit(pregnant) {
  return pregnant ? CAFFEINE_LIMIT_MG.pregnant : CAFFEINE_LIMIT_MG.adult
}

// 저장된 값이 없거나 범위를 벗어나면 그 항목만 비운다.
export function normalizeProfile(data) {
  const pregnant = data?.pregnant === true
  const bedtimeMin = Number.isInteger(data?.bedtimeMin) && between(data.bedtimeMin, 0, 1439) ? data.bedtimeMin : null
  return {
    proteinGoalG: between(data?.proteinGoalG, 1, 300) ? data.proteinGoalG : null,
    customLimitMg: between(data?.customLimitMg, 1, officialLimit(pregnant)) ? data.customLimitMg : null,
    bedtimeMin,
    pregnant,
    timeAlerts: bedtimeMin != null,
  }
}

export function timeText(min) {
  if (min == null) return ''
  return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`
}

export function formFromProfile(profile) {
  return {
    protein: profile.proteinGoalG == null ? '' : String(profile.proteinGoalG),
    limit: profile.customLimitMg == null ? '' : String(profile.customLimitMg),
    bedtime: timeText(profile.bedtimeMin),
    pregnant: profile.pregnant,
  }
}

// 입력값 검사. 빈칸은 '정하지 않음'이다. 카페인 상한은 공식 권고량보다 낮출 수만 있다.
export function profileFromForm(form) {
  const protein = blank(form.protein) ? null : Number(form.protein)
  const limit = blank(form.limit) ? null : Number(form.limit)
  const max = officialLimit(form.pregnant)
  if (protein !== null && !between(protein, 1, 300)) return { error: '단백질 목표는 1~300 사이 숫자로 적어 주세요.' }
  if (limit !== null && !between(limit, 1, max)) return { error: `카페인 상한은 1~${max} 사이 숫자로 적어 주세요. 권고량보다 높일 수는 없어요.` }
  const time = blank(form.bedtime) ? null : String(form.bedtime).match(/^(\d{2}):(\d{2})$/)
  if (!blank(form.bedtime) && (!time || Number(time[1]) > 23 || Number(time[2]) > 59)) return { error: '취침 시각을 다시 골라 주세요.' }
  return {
    profile: normalizeProfile({
      proteinGoalG: protein,
      customLimitMg: limit,
      bedtimeMin: time ? Number(time[1]) * 60 + Number(time[2]) : null,
      pregnant: form.pregnant,
    }),
  }
}

// 화면 문구용: 지금 쓰는 카페인 기준의 이름
export function limitName(profile) {
  return profile.customLimitMg == null ? '권고량' : '설정한 상한'
}

export function limitNote(profile) {
  if (profile.customLimitMg != null) return `설정한 상한 ${profile.customLimitMg}mg 기준`
  return profile.pregnant ? '식약처 임산부 최대 권고량 기준' : '식약처 성인 최대 권고량 기준 · 민감하면 설정에서 낮출 수 있어요'
}
