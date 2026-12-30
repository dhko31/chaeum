import { convertFact, exactFact, lessThanFact, missingFact, notDetectedFact, numericFromFact, validNutrientNumber } from './nutrientFact.js'
import { normalizeDrink } from './drinkModel.js'
import { dateKey } from './chaeum_storage.js'

const LABEL_SOURCE = {
  label: '영양성분표 사진 확인',
  url: null,
  reliability: 'label',
}
const USER_SOURCE = { label: '사용자 입력', url: null, checkedAt: null, reliability: 'user' }
const UNVERIFIED_SOURCE = { label: '미확인', url: null, checkedAt: null, reliability: 'unverified' }

export const EMPTY_NUTRIENT = { kind: 'missing', value: '', lessThan: '' }

export function emptyScanForm() {
  return {
    name: '',
    volumeMl: '',
    servingMl: '',
    basis: '',
    protein: { ...EMPTY_NUTRIENT },
    sugar: { ...EMPTY_NUTRIENT },
    caffeine: { ...EMPTY_NUTRIENT },
    caffeineBasisMl: '',
  }
}

function fieldFromParsed(item) {
  const fact = item?.fact
  if (!fact || fact.kind === 'missing') return { ...EMPTY_NUTRIENT }
  if (fact.kind === 'notDetected') return { kind: 'notDetected', value: '0', lessThan: '' }
  if (fact.kind === 'lessThan') return { kind: 'lessThan', value: '', lessThan: String(fact.lessThan) }
  return { kind: 'exact', value: String(fact.value), lessThan: '' }
}

export function formFromParsed(parsed) {
  const form = emptyScanForm()
  if (!parsed) return form
  return {
    ...form,
    name: parsed.name || '',
    volumeMl: parsed.volumeMl == null ? '' : String(parsed.volumeMl),
    servingMl: parsed.servingMl == null ? '' : String(parsed.servingMl),
    basis: parsed.nutritionBasis || '',
    protein: fieldFromParsed(parsed.protein),
    sugar: fieldFromParsed(parsed.sugar),
    caffeine: fieldFromParsed(parsed.caffeine),
    caffeineBasisMl: parsed.caffeine?.basisMl == null ? '' : String(parsed.caffeine.basisMl),
  }
}

function optionalMl(text) {
  if (text == null || String(text).trim() === '') return null
  const value = Number(text)
  return Number.isFinite(value) && value > 0 && value <= 5000 ? value : null
}

function factFromField(field, unit, basisMl) {
  if (!field || field.kind === 'missing') return missingFact(unit, basisMl)
  if (field.kind === 'notDetected') return notDetectedFact(unit, basisMl)
  if (field.kind === 'lessThan') {
    if (String(field.lessThan ?? '').trim() === '') return missingFact(unit, basisMl)
    const lessThan = Number(field.lessThan)
    if (!validNutrientNumber(lessThan) || lessThan <= 0) return missingFact(unit, basisMl)
    return lessThanFact(lessThan, unit, basisMl)
  }
  if (String(field.value).trim() === '') return missingFact(unit, basisMl)
  const value = Number(field.value)
  if (!validNutrientNumber(value)) return missingFact(unit, basisMl)
  return exactFact(value, unit, basisMl)
}

function sameField(left, right) {
  return left?.kind === right?.kind
    && String(left?.value ?? '') === String(right?.value ?? '')
    && String(left?.lessThan ?? '') === String(right?.lessThan ?? '')
}

function sourceFor(known, edited) {
  if (!known) return { ...UNVERIFIED_SOURCE }
  if (edited) return { ...USER_SOURCE }
  return { ...LABEL_SOURCE, checkedAt: dateKey() }
}

function servingMlOf(form, volumeMl, servingMl) {
  if (form.basis === 'per100') return servingMl ?? volumeMl
  if (form.basis === 'serving') return servingMl ?? volumeMl
  return volumeMl ?? servingMl
}

function basisMlOf(form, volumeMl, servingMl) {
  if (form.basis === 'per100') return 100
  if (form.basis === 'serving') return servingMl ?? volumeMl
  if (form.basis === 'whole') return volumeMl ?? servingMl
  return servingMl ?? volumeMl
}

export function readScanForm(form) {
  const name = form.name.trim()
  const volumeMl = optionalMl(form.volumeMl)
  const servingMl = optionalMl(form.servingMl)
  const caffeineBasisMl = optionalMl(form.caffeineBasisMl)
  if (!name) return { error: '음료 이름을 적어 주세요.' }
  if (form.volumeMl.trim() !== '' && volumeMl == null) return { error: '총내용량은 1~5000mL 사이로 적어 주세요.' }
  if (form.servingMl.trim() !== '' && servingMl == null) return { error: '1회 제공량은 1~5000mL 사이로 적어 주세요.' }
  if (!form.basis) return { error: '영양성분 표시 기준을 골라 주세요.' }
  if (form.basis === 'per100' && volumeMl == null && servingMl == null) {
    return { error: '100mL당 값은 총내용량이나 1회 제공량이 있어야 한 잔으로 바꿀 수 있어요.' }
  }
  const drinkServingMl = servingMlOf(form, volumeMl, servingMl)
  const nutritionBasisMl = basisMlOf(form, volumeMl, servingMl)
  if (!(nutritionBasisMl > 0) || !(drinkServingMl > 0)) {
    return { error: '한 잔으로 계산할 용량을 적어 주세요.' }
  }

  const caffeineNeedsBasis = form.caffeine?.kind === 'exact' || form.caffeine?.kind === 'lessThan'
  const labeledFacts = {
    proteinG: factFromField(form.protein, 'g', nutritionBasisMl),
    sugarG: factFromField(form.sugar, 'g', nutritionBasisMl),
    // 카페인 기준이 없으면 100mL당 같은 일반 표시 기준을 적용하지 않는다.
    caffeineMg: caffeineNeedsBasis && caffeineBasisMl == null
      ? missingFact('mg', null)
      : factFromField(form.caffeine, 'mg', caffeineBasisMl),
  }
  if (![labeledFacts.proteinG, labeledFacts.sugarG, labeledFacts.caffeineMg].some((fact) => fact.kind !== 'missing')) {
    return { error: '단백질, 당류, 카페인 중 하나는 확인해 주세요. 모르면 비워 둘 수 있지만 모두 비우면 등록할 수 없어요.' }
  }

  return {
    drink: {
      name,
      volumeMl,
      servingMl: drinkServingMl,
      nutritionBasis: form.basis,
      nutritionBasisMl,
      caffeineBasisMl: caffeineBasisMl,
      labeledFacts,
    },
  }
}

export function drinkFromConfirmedScan(form, parsedForm = emptyScanForm(), id = crypto.randomUUID(), confirmed = false) {
  if (!confirmed) return { error: '사진과 인식 결과를 확인한 뒤에만 저장할 수 있어요.' }
  const { error, drink } = readScanForm(form)
  if (error) return { error }
  const servingMl = drink.servingMl
  const nutrientFacts = {
    proteinG: convertFact(drink.labeledFacts.proteinG, drink.labeledFacts.proteinG.basisMl, servingMl),
    sugarG: convertFact(drink.labeledFacts.sugarG, drink.labeledFacts.sugarG.basisMl, servingMl),
    caffeineMg: convertFact(drink.labeledFacts.caffeineMg, drink.labeledFacts.caffeineMg.basisMl, servingMl),
  }
  const nutrientSources = {
    proteinG: sourceFor(drink.labeledFacts.proteinG.kind !== 'missing', !sameField(form.protein, parsedForm.protein)),
    sugarG: sourceFor(drink.labeledFacts.sugarG.kind !== 'missing', !sameField(form.sugar, parsedForm.sugar)),
    caffeineMg: sourceFor(drink.labeledFacts.caffeineMg.kind !== 'missing', !sameField(form.caffeine, parsedForm.caffeine)),
  }
  const edited = ['protein', 'sugar', 'caffeine'].some((key) => !sameField(form[key], parsedForm[key]))
    || form.name.trim() !== (parsedForm.name || '').trim()
    || form.basis !== (parsedForm.basis || '')
  return {
    drink: normalizeDrink({
      id,
      name: drink.name,
      category: 'other',
      volumeMl: drink.volumeMl,
      servingMl,
      nutritionBasis: drink.nutritionBasis,
      nutritionBasisMl: drink.nutritionBasisMl,
      caffeineBasisMl: drink.caffeineBasisMl,
      labeledFacts: drink.labeledFacts,
      nutrientFacts,
      proteinG: numericFromFact(nutrientFacts.proteinG),
      sugarG: numericFromFact(nutrientFacts.sugarG),
      caffeineMg: numericFromFact(nutrientFacts.caffeineMg),
      nutrientSources,
      source: edited ? { ...USER_SOURCE } : { ...LABEL_SOURCE, checkedAt: dateKey() },
      sample: false,
    }),
  }
}
