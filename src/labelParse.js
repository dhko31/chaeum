import { exactFact, lessThanFact, missingFact, notDetectedFact } from './nutrientFact.js'

const ML = '(?:mL|ml|ML|㎖)'
const G = '(?:g|G|ｇ)'
const MG = '(?:mg|MG|mG|㎎)'
const NUM = '(\\d+(?:\\.\\d+)?)'

function compact(text) {
  return String(text || '').replace(/\u00a0/g, ' ').replace(/[ \t]+/g, ' ').trim()
}

function linesOf(text) {
  return String(text || '').split(/\r?\n/).map((line) => compact(line)).filter(Boolean)
}

function inVolumeRange(value) {
  return Number.isFinite(value) && value > 0 && value <= 5000
}

function readMl(text, pattern) {
  const match = compact(text).match(pattern)
  if (!match) return null
  const value = Number(match[1])
  return inVolumeRange(value) ? value : null
}

function nutrientMissing(unit, basisMl) {
  return { fact: missingFact(unit, basisMl), status: 'missing', raw: null }
}

function nutrientUnrecognized(unit, basisMl, raw) {
  return { fact: missingFact(unit, basisMl), status: 'unrecognized', raw }
}

const NEXT_NUTRIENT = /(?:단백질|총\s*당류|당류|카페인(?:\s*함량)?|나트륨|지방|탄수화물|콜레스테롤|트랜스지방)/

function clipNutrientSnippet(snippet, names) {
  const nameMatch = snippet.match(new RegExp(`^(?:${names})`))
  if (!nameMatch) return snippet.trim()
  const rest = snippet.slice(nameMatch[0].length)
  const stop = rest.search(NEXT_NUTRIENT)
  return (stop >= 0 ? snippet.slice(0, nameMatch[0].length + stop) : snippet).trim()
}

// 성분 이름이 나온 곳을 모두 모은다. '단백질 음료' 같은 제품명이 표보다 먼저 나올 수 있다.
function findNutrientSnippets(text, names) {
  const found = []
  for (const line of linesOf(text)) {
    for (const match of line.matchAll(new RegExp(`(?:${names})`, 'g'))) {
      found.push(clipNutrientSnippet(line.slice(match.index), names))
    }
  }
  return found
}

function sameFact(a, b) {
  return a.kind === b.kind && a.value === b.value && a.lessThan === b.lessThan
}

// 읽힌 값이 하나면 그 값을 쓴다. 서로 다른 값이 읽히면 고르지 않고 비워 둔다.
function parseNutrient(text, names, unit, basisMl) {
  const results = findNutrientSnippets(text, names).map((snippet) => parseSnippet(snippet, unit, basisMl))
  const read = results.filter((item) => item.status === 'ok')
  if (read.length > 0) {
    if (read.every((item) => sameFact(item.fact, read[0].fact))) return read[0]
    return nutrientUnrecognized(unit, basisMl, read.map((item) => item.raw).join(' / '))
  }
  return results.find((item) => item.status === 'unrecognized') ?? nutrientMissing(unit, basisMl)
}

// 단위가 분명한 값만 읽는다. g가 8로 보이거나 소수점이 빠진 숫자는 추정하지 않는다.
function parseSnippet(snippet, unit, basisMl) {
  if (/불검출/.test(snippet)) {
    return { fact: notDetectedFact(unit, basisMl), status: 'ok', raw: snippet }
  }
  if (/(표시사항\s*없음|함량\s*없음|해당\s*없음)/.test(snippet)) {
    return nutrientMissing(unit, basisMl)
  }

  const unitPattern = unit === 'mg' ? MG : G
  const less = snippet.match(new RegExp(`${NUM}\\s*${unitPattern}\\s*미만`))
  if (less) {
    return { fact: lessThanFact(Number(less[1]), unit, basisMl), status: 'ok', raw: snippet }
  }

  const exact = snippet.match(new RegExp(`${NUM}\\s*${unitPattern}(?!\\s*미만)`))
  if (exact) {
    const value = Number(exact[1])
    if (!Number.isFinite(value) || value < 0) return nutrientUnrecognized(unit, basisMl, snippet)
    return { fact: exactFact(value, unit, basisMl), status: 'ok', raw: snippet }
  }

  if (/\d/.test(snippet) || /미만|이상/.test(snippet)) {
    return nutrientUnrecognized(unit, basisMl, snippet)
  }
  return nutrientMissing(unit, basisMl)
}

function parseCaffeine(text) {
  if (findNutrientSnippets(text, '카페인(?:\\s*함량)?').length === 0) return { ...nutrientMissing('mg', null), basisMl: null }

  const basisMatch = compact(text).match(new RegExp(`카페인(?:\\s*함량)?[^\\d\\n]{0,16}${NUM}\\s*${ML}\\s*당`))
  const basisMl = basisMatch ? Number(basisMatch[1]) : null
  const parsed = parseNutrient(text, '카페인(?:\\s*함량)?', 'mg', inVolumeRange(basisMl) ? basisMl : null)
  return { ...parsed, basisMl: inVolumeRange(basisMl) ? basisMl : parsed.fact.basisMl }
}

function parseName(text) {
  const skip = /^(영양정보|영양성분|nutrition facts?)$/i
  const nutrientLine = /내용량|제공량|단백질|당류|카페인|나트륨|지방|탄수화물|콜레스테롤|트랜스/
  // '셀렉스 단백질 음료'처럼 성분 이름이 든 제품명은 숫자 없이 음료 종류로 끝날 때만 이름으로 본다.
  const productName = /^\D*(?:음료|드링크|두유|우유|라떼|커피|쉐이크|셰이크)$/
  for (const line of linesOf(text)) {
    if (skip.test(line) || (nutrientLine.test(line) && !productName.test(line))) continue
    if (line.length < 2 || line.length > 40) continue
    if (/^[\d\s.]+$/.test(line)) continue
    return line
  }
  return null
}

function detectBasis(text, servingMl, volumeMl) {
  const flat = compact(text)
  if (new RegExp(`100\\s*${ML}\\s*당`).test(flat)) return { nutritionBasis: 'per100', nutritionBasisMl: 100 }
  if (servingMl != null) return { nutritionBasis: 'serving', nutritionBasisMl: servingMl }
  // 100mL당이 깨져 보이면 한 병 기준으로 단정하지 않는다.
  if (/100/.test(flat) && /당/.test(flat)) return { nutritionBasis: null, nutritionBasisMl: null }
  if (volumeMl != null) return { nutritionBasis: 'whole', nutritionBasisMl: volumeMl }
  return { nutritionBasis: null, nutritionBasisMl: null }
}

export function parseLabelText(text) {
  const source = String(text || '')
  const volumeMl = readMl(source, new RegExp(`총\\s*내용량\\s*${NUM}\\s*${ML}`))
  const servingMl = readMl(source, new RegExp(`(?:1회\\s*)?제공량\\s*${NUM}\\s*${ML}`))
  const basis = detectBasis(source, servingMl, volumeMl)
  const protein = parseNutrient(source, '단백질', 'g', basis.nutritionBasisMl)
  const sugar = parseNutrient(source, '총\\s*당류|당류', 'g', basis.nutritionBasisMl)
  const caffeine = parseCaffeine(source)
  const warnings = []

  if (!volumeMl && /내용량/.test(source)) warnings.push('총내용량을 숫자와 mL 단위로 확인하지 못했습니다.')
  if (!servingMl && /제공량/.test(source)) warnings.push('1회 제공량을 숫자와 mL 단위로 확인하지 못했습니다.')
  if (!basis.nutritionBasis && /100/.test(source) && /당/.test(source)) {
    warnings.push('100mL당 기준을 확인하지 못했습니다. 표시 기준을 직접 골라 주세요.')
  }
  for (const [label, item] of [['단백질', protein], ['당류', sugar], ['카페인', caffeine]]) {
    if (item.status === 'unrecognized') warnings.push(`${label} 숫자나 단위를 확인하지 못해 비워 두었습니다.`)
  }
  if (caffeine.status === 'missing' && /카페인/.test(source)) {
    warnings.push('카페인 함량이 확인되지 않았습니다. 표시사항 없음은 0mg이 아닙니다.')
  } else if (caffeine.status === 'missing') {
    warnings.push('카페인 표기를 찾지 못했습니다. 영양성분표 밖도 확인해 주세요.')
  }

  return {
    name: parseName(source),
    volumeMl,
    servingMl,
    nutritionBasis: basis.nutritionBasis,
    nutritionBasisMl: basis.nutritionBasisMl,
    protein,
    sugar,
    caffeine,
    warnings,
    rawText: source,
  }
}

export function emptyParsedLabel() {
  return parseLabelText('')
}
