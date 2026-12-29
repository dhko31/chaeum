// 저장 담당: 이 브라우저 안(localStorage)에만 저장한다. 서버로 보내지 않는다.
import { normalizeDrinks } from './drinkModel.js'
import { normalizeProfile } from './profile.js'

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

// 목록 읽기: 저장된 것이 없거나 깨져 있으면 fallback을 쓴다.
function readList(key, fallback) {
  try {
    const data = JSON.parse(localStorage.getItem(key))
    return Array.isArray(data) ? data : fallback
  } catch {
    return fallback
  }
}

export const loadEntries = () => readList(ENTRIES_KEY, [])
export const loadDrinks = () => normalizeDrinks(readList(DRINKS_KEY, SAMPLE_DRINKS))

export function loadProfile() {
  try {
    return normalizeProfile(JSON.parse(localStorage.getItem(PROFILE_KEY)))
  } catch {
    return normalizeProfile(null)
  }
}

// 목록과 설정 저장하기: 성공하면 true, 브라우저가 막으면 false
export function saveList(key, list) {
  try {
    localStorage.setItem(key, JSON.stringify(list))
    return true
  } catch {
    return false
  }
}
