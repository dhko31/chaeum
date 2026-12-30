import { displayAmount, factText, scaleFact } from './nutrientFact.js'

function nutrientText(label, value, unit, fact) {
  if (fact) return `${label} ${factText(fact, unit)}`
  if (value == null) return `${label} 미입력`
  return `${label} ${displayAmount(value)}${unit}`
}

// 함량을 글자로: 정확한 숫자, 미입력, 불검출, 특정 값 미만을 구분한다.
export function amountText(d) {
  return [
    nutrientText('단백질', d.proteinG, 'g', d.nutrientFacts?.proteinG),
    nutrientText('카페인', d.caffeineMg, 'mg', d.nutrientFacts?.caffeineMg),
    nutrientText('당류', d.sugarG, 'g', d.nutrientFacts?.sugarG),
  ].join(' · ')
}

// 기록 한 줄에서 크게 보여 줄 성분. 커피·차·에너지음료는 카페인을, 나머지는 단백질을 먼저 본다.
const CAFFEINE_FIRST = ['coffee', 'tea', 'energy']
export function entryHighlight(entry) {
  const protein = entry.proteinG > 0 && { text: `단백질 +${displayAmount(entry.proteinG)}g`, className: 'protein-text' }
  const caffeine = entry.caffeineMg > 0 && { text: `카페인 +${displayAmount(entry.caffeineMg)}mg`, className: 'caffeine-text' }
  const first = CAFFEINE_FIRST.includes(entry.category) ? caffeine || protein : protein || caffeine
  if (first) return first
  return { text: entry.sugarG == null ? '당류 미입력' : `당류 ${displayAmount(entry.sugarG)}g`, className: 'sugar-text' }
}

export function intakeAmountText(drink, portion = 1) {
  if (!drink?.nutrientFacts) {
    return amountText({
      proteinG: drink?.proteinG,
      caffeineMg: drink?.caffeineMg,
      sugarG: drink?.sugarG,
    })
  }
  return amountText({
    ...drink,
    nutrientFacts: {
      proteinG: scaleFact(drink.nutrientFacts.proteinG, portion),
      caffeineMg: scaleFact(drink.nutrientFacts.caffeineMg, portion),
      sugarG: scaleFact(drink.nutrientFacts.sugarG, portion),
    },
  })
}

function labeledPart(label, fact, unit, basisLabel) {
  const shown = fact?.kind === 'exact' && fact.labeledText ? fact.labeledText : factText(fact, unit)
  const basis = fact?.basisMl ? ` · ${fact.basisMl}mL 기준` : basisLabel ? ` · ${basisLabel}` : ''
  return `${label} ${shown}${basis}`
}

export function labeledAmountText(drink) {
  const facts = drink?.labeledFacts
  if (!facts) return null
  const basisLabel = drink?.nutritionBasisLabel || null
  return `원본 표시 · ${labeledPart('단백질', facts.proteinG, 'g', basisLabel)} · ${labeledPart('카페인', facts.caffeineMg, 'mg', basisLabel)} · ${labeledPart('당류', facts.sugarG, 'g', basisLabel)}`
}

export function conversionNotes(drink) {
  return Array.isArray(drink?.conversions) ? drink.conversions : []
}
