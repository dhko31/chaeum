// 저장 담당: 이 브라우저 안(localStorage)에만 저장한다. 서버로 보내지 않는다.
export const ENTRIES_KEY = 'chaeum.entries.v1' // 마신 기록
export const DRINKS_KEY = 'chaeum.drinks.v1'   // 내 음료 목록

// 처음 열었을 때 보여줄 예시 음료. sample이 true면 화면에 '예시'라고 표시한다.
const SAMPLE_DRINKS = [
  { id: 'protein', name: '단백질 음료', proteinG: 20, sugarG: 3, caffeineMg: 0, sample: true },
  { id: 'soy', name: '고단백 두유', proteinG: 9, sugarG: 5, caffeineMg: 0, sample: true },
  { id: 'americano', name: '아메리카노', proteinG: 0, sugarG: 0, caffeineMg: 132, sample: true },
  { id: 'energy', name: '에너지음료', proteinG: 0, sugarG: 27, caffeineMg: 80, sample: true },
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
export const loadDrinks = () => readList(DRINKS_KEY, SAMPLE_DRINKS)

// 목록 저장하기: 성공하면 true, 브라우저가 막으면 false
export function saveList(key, list) {
  try {
    localStorage.setItem(key, JSON.stringify(list))
    return true
  } catch {
    return false
  }
}
