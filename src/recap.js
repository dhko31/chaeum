import { nutrientQuality, summarizeQuality } from './dataQuality.js'
import { dateKey } from './dateKey.js'
import { compareEntryTime } from './entryTime.js'

const NUTRIENTS = [
  { key: 'proteinG', fact: 'proteinG', unit: 'g', label: '단백질' },
  { key: 'caffeineMg', fact: 'caffeineMg', unit: 'mg', label: '카페인' },
  { key: 'sugarG', fact: 'sugarG', unit: 'g', label: '총당류' },
]

function round1(value) {
  return Math.round(value * 10) / 10
}

export function parseDateKey(key) {
  const [year, month, day] = String(key).split('-').map(Number)
  return new Date(year, month - 1, day)
}

export function shiftDateKey(key, days) {
  const date = parseDateKey(key)
  date.setDate(date.getDate() + days)
  return dateKey(date)
}

export function periodDateKeys(today, days) {
  const count = days === 30 ? 30 : 7
  return Array.from({ length: count }, (_, index) => shiftDateKey(today, index - (count - 1)))
}

export function nutrientMissing(entry, key) {
  return ['lessThan', 'missing'].includes(nutrientQuality(entry, key))
}

function sumConfirmed(entries, key) {
  let sum = 0
  let missing = 0
  for (const entry of entries) {
    if (nutrientMissing(entry, key)) missing += 1
    else if (nutrientQuality(entry, key) !== 'notDetected') sum += entry[key]
  }
  return { sum: round1(sum), missing }
}

export function summarizeEntries(entries) {
  if (!entries.length) {
    return {
      recorded: false,
      count: 0,
      proteinG: null,
      caffeineMg: null,
      sugarG: null,
      proteinMissing: 0,
      caffeineMissing: 0,
      sugarMissing: 0,
      quality: summarizeQuality(entries),
    }
  }
  const protein = sumConfirmed(entries, 'proteinG')
  const caffeine = sumConfirmed(entries, 'caffeineMg')
  const sugar = sumConfirmed(entries, 'sugarG')
  return {
    recorded: true,
    count: entries.length,
    proteinG: protein.missing === entries.length ? null : protein.sum,
    caffeineMg: caffeine.missing === entries.length ? null : caffeine.sum,
    sugarG: sugar.missing === entries.length ? null : sugar.sum,
    proteinMissing: protein.missing,
    caffeineMissing: caffeine.missing,
    sugarMissing: sugar.missing,
    quality: summarizeQuality(entries),
  }
}

export function frequentDrinks(entries) {
  const counts = new Map()
  for (const entry of entries) {
    const name = entry.name || '이름 없는 음료'
    counts.set(name, (counts.get(name) || 0) + 1)
  }
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'ko'))
}

export function buildRecap(entries, { today = dateKey(), days = 7 } = {}) {
  const dates = periodDateKeys(today, days)
  const dateSet = new Set(dates)
  const inPeriod = (entries || []).filter((entry) => dateSet.has(entry.date))
  const daysOut = dates.map((date) => {
    const dayEntries = inPeriod
      .filter((entry) => entry.date === date)
      .slice()
      .sort(compareEntryTime)
    return { date, entries: dayEntries, ...summarizeEntries(dayEntries) }
  })
  const totals = summarizeEntries(inPeriod)
  return {
    today,
    days: days === 30 ? 30 : 7,
    dates,
    daySummaries: daysOut,
    entries: inPeriod.slice().sort((a, b) => {
      if (a.date === b.date) return compareEntryTime(a, b)
      return a.date < b.date ? -1 : 1
    }),
    totals,
    frequent: frequentDrinks(inPeriod),
    recordedDayCount: daysOut.filter((day) => day.recorded).length,
    emptyDayCount: daysOut.filter((day) => !day.recorded).length,
    nutrients: NUTRIENTS,
  }
}

export function recapDay(recap, date) {
  return recap.daySummaries.find((day) => day.date === date) || null
}
