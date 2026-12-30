// 날짜 이름표: 내 컴퓨터 시각 기준 '2026-12-27' 형식
export function dateKey(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
