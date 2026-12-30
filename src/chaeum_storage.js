// 저장 담당: 이 브라우저 안(localStorage)에만 저장한다. 서버로 보내지 않는다.
import { normalizeDrinks } from './drinkModel.js'
import { normalizeProfile } from './profile.js'
import { validNutrientNumber } from './nutrientFact.js'

export const ENTRIES_KEY = 'chaeum.entries.v1' // 마신 기록
export const DRINKS_KEY = 'chaeum.drinks.v1'   // 내 음료 목록
export const PROFILE_KEY = 'chaeum.profile.v1' // 개인 설정

const SAMPLE_SOURCE = { label: '화면 확인용 예시 값', url: null, checkedAt: null, reliability: 'estimated' }

// 처음 열었을 때 보여줄 예시 음료. sample이 true면 화면에 '예시'라고 표시한다.
const SAMPLE_DRINKS = [
  { id: 'protein', name: '단백질 음료', category: 'protein', servingMl: 250, proteinG: 20, sugarG: 3, caffeineMg: 0, sample: true, source: SAMPLE_SOURCE },
  { id: 'soy', name: '고단백 두유', category: 'soy', servingMl: 190, proteinG: 9, sugarG: 5, caffeineMg: 0, sample: true, source: SAMPLE_SOURCE },
  { id: 'americano', name: '아메리카노', category: 'coffee', servingMl: 250, proteinG: 0, sugarG: 0, caffeineMg: 132, sample: true, source: SAMPLE_SOURCE },
  { id: 'energy', name: '에너지음료', category: 'energy', servingMl: 250, proteinG: 0, sugarG: 27, caffeineMg: 80, sample: true, source: SAMPLE_SOURCE },
]

// 날짜 이름표: 내 컴퓨터 시각 기준 '2026-12-27' 형식
export function dateKey(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

// 읽기만 할 때는 원본을 절대 덮어쓰지 않는다. 유효한 행은 옛 필드·값 그대로 사용한다.
const recordObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const text = (value) => typeof value === 'string' && value.trim() !== ''
const numberOrNull = (value, positive = false) => {
  // 옛/손상 데이터에서 명시적인 숫자 문자열은 복구하되, 빈칸·불리언은 0이 아니다.
  const n = typeof value === 'string' && /^\d+(?:\.\d+)?$/.test(value.trim()) ? Number(value) : value
  return validNutrientNumber(n) && (!positive || n > 0) ? n : null
}
function validDate(value) {
  if (!text(value) || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value + 'T00:00:00Z')
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

function sanitizeSource(source) {
  if (!recordObject(source)) return null
  const clean = { ...source }
  for (const field of ['label', 'url', 'checkedAt', 'reliability']) {
    if (field in clean && clean[field] != null && typeof clean[field] !== 'string') clean[field] = null
  }
  return clean
}

function sanitizeRow(row, key) {
  if (!recordObject(row) || !text(row.id) || !text(row.name)) return null
  if (key === ENTRIES_KEY && !validDate(row.date)) return null
  const clean = { ...row }
  for (const field of ['proteinG', 'caffeineMg', 'sugarG', 'servingMl', 'volumeMl', 'drankMl', 'portion', 'nutritionBasisMl', 'caffeineBasisMl', 'cupCapacityMl']) {
    if (field in clean) clean[field] = numberOrNull(clean[field], !['proteinG', 'caffeineMg', 'sugarG'].includes(field))
  }
  if ('timeMin' in clean && (!Number.isInteger(clean.timeMin) || clean.timeMin < 0 || clean.timeMin >= 1440)) clean.timeMin = null
  for (const field of ['category', 'brand', 'manufacturer', 'version', 'containerKind', 'sizeLabel', 'nutritionBasisLabel', 'temperature', 'kind', 'barcode']) {
    if (field in clean && clean[field] != null && typeof clean[field] !== 'string') clean[field] = null
  }
  for (const group of ['nutrientFacts', 'labeledFacts']) {
    if (clean[group] == null) continue
    if (!recordObject(clean[group])) {
      clean[group] = null
      continue
    }
    clean[group] = { ...clean[group] }
    for (const nutrient of ['proteinG', 'caffeineMg', 'sugarG']) {
      const fact = clean[group][nutrient]
      if (fact == null) continue
      const unit = nutrient === 'caffeineMg' ? 'mg' : 'g'
      const valid = recordObject(fact) && fact.unit === unit &&
        (fact.kind === 'missing' || fact.kind === 'notDetected' ||
          (fact.kind === 'exact' && validNutrientNumber(fact.value)) ||
          (fact.kind === 'lessThan' && validNutrientNumber(fact.lessThan) && fact.lessThan > 0))
      if (!valid) {
        clean[group][nutrient] = { kind: 'missing', unit, value: null, basisMl: null, lessThan: null, labeledText: '미입력' }
        if (group === 'nutrientFacts') clean[nutrient] = null
      } else {
        if (fact.labeledText != null && typeof fact.labeledText !== 'string') {
          clean[group][nutrient] = { ...fact, labeledText: null }
        }
        if (group !== 'nutrientFacts') continue
        // 과거 기록의 저장값과 표시 사실이 충돌하면 임의로 새 영양값을 만들지 않는다.
        const numeric = fact.kind === 'exact' ? fact.value : fact.kind === 'notDetected' ? 0 : null
        if ((clean[nutrient] ?? null) !== numeric) {
          clean[group][nutrient] = { kind: 'missing', unit, value: null, basisMl: null, lessThan: null, labeledText: '미입력' }
          clean[nutrient] = null
        }
      }
    }
  }
  if (clean.source != null) clean.source = sanitizeSource(clean.source)
  if (clean.nutrientSources != null) {
    clean.nutrientSources = recordObject(clean.nutrientSources)
      ? Object.fromEntries(Object.entries(clean.nutrientSources).map(([key, source]) => [key, sanitizeSource(source) ?? { reliability: 'unverified', label: '출처 미확인', url: null, checkedAt: null }]))
      : null
  }
  if (Array.isArray(clean.conversions)) {
    clean.conversions = clean.conversions.filter(recordObject).map((note) => {
      const safe = { ...note }
      for (const field of ['key', 'method', 'convertedText', 'sourceLabel', 'checkedAt']) {
        if (field in safe && safe[field] != null && typeof safe[field] !== 'string') safe[field] = null
      }
      return safe
    })
  }
  else if (clean.conversions != null) clean.conversions = null
  return clean
}

function inspect(key) {
  const raw = localStorage.getItem(key)
  if (raw == null) return { raw, data: key === DRINKS_KEY ? SAMPLE_DRINKS : key === PROFILE_KEY ? null : [], damaged: false }
  try {
    const parsed = JSON.parse(raw)
    if (key === PROFILE_KEY) return { raw, data: recordObject(parsed) ? parsed : null, damaged: !recordObject(parsed) }
    if (!Array.isArray(parsed)) return { raw, data: [], damaged: true }
    const seen = new Set()
    const data = []
    for (const row of parsed) {
      const clean = sanitizeRow(row, key)
      if (!clean || seen.has(clean.id)) continue
      seen.add(clean.id)
      data.push(clean)
    }
    return { raw, data, damaged: JSON.stringify(data) !== JSON.stringify(parsed) }
  } catch {
    return { raw, data: key === PROFILE_KEY ? null : [], damaged: true }
  }
}

function read(key, fallback) {
  try { return inspect(key).data } catch { return fallback }
}
export const loadEntries = () => read(ENTRIES_KEY, [])
export const loadDrinks = () => normalizeDrinks(read(DRINKS_KEY, SAMPLE_DRINKS))
export const loadProfile = () => normalizeProfile(read(PROFILE_KEY, null))

export const recoveryKey = (key) => `${key}.recovery`

export function storageStatus() {
  try {
    const keys = [ENTRIES_KEY, DRINKS_KEY, PROFILE_KEY]
    return {
      damaged: keys.some((key) => inspect(key).damaged),
      backedUp: keys.some((key) => localStorage.getItem(recoveryKey(key)) != null),
      unavailable: false,
    }
  } catch {
    return { damaged: false, backedUp: false, unavailable: true }
  }
}

// 수정할 때에만 손상된 기존 값을 별도 키에 그대로 보존한다.
// 이미 다른 복구본이 있거나 용량이 부족하면 원본을 덮어쓰지 않는다.
export function saveList(key, list) {
  try {
    const existing = inspect(key)
    if (existing.damaged) {
      const backupKey = recoveryKey(key)
      const previous = localStorage.getItem(backupKey)
      if (previous != null && previous !== existing.raw) return false
      if (previous == null) localStorage.setItem(backupKey, existing.raw)
    }
    localStorage.setItem(key, JSON.stringify(list))
    return true
  } catch {
    return false
  }
}
