import { dateKey } from './dateKey.js'

// 마신 시각 고치기. 날짜·시각이 비었거나 미래면 저장하지 않는다.
export function parseEntryWhen({ date, time }, now = new Date()) {
  const d = String(date || '').match(/^(\d{4})-(\d{2})-(\d{2})$/)
  const t = String(time || '').match(/^(\d{2}):(\d{2})$/)
  if (!d || !t) return { error: '날짜와 시각을 모두 골라 주세요.' }
  const hours = Number(t[1])
  const minutes = Number(t[2])
  const when = new Date(Number(d[1]), Number(d[2]) - 1, Number(d[3]), hours, minutes)
  if (hours > 23 || minutes > 59 || dateKey(when) !== d[0]) return { error: '날짜와 시각을 다시 확인해 주세요.' }
  if (when > now) return { error: '아직 오지 않은 시각은 기록할 수 없어요.' }
  return { when: { date: d[0], timeMin: hours * 60 + minutes } }
}

export function clockText(min) {
  if (!Number.isInteger(min) || min < 0 || min >= 1440) return '시각 미확인'
  const value = min
  return `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`
}

const timeOrder = (entry) => Number.isInteger(entry.timeMin) && entry.timeMin >= 0 && entry.timeMin < 1440 ? entry.timeMin : Infinity
export function compareEntryTime(a, b) {
  const left = timeOrder(a)
  const right = timeOrder(b)
  return left === right ? 0 : left < right ? -1 : 1
}
export function sortByTime(entries) {
  return entries.slice().sort(compareEntryTime)
}
