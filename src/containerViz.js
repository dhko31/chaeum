const POSITIVE = (value) => Number.isFinite(value) && value > 0

export const CONTAINER_KINDS = ['bottle', 'can', 'carton', 'cup']

export const CONTAINER_LABELS = {
  bottle: '병',
  can: '캔',
  carton: '종이팩',
  cup: '컵',
  unknown: '용기',
}

function knownMl(value) {
  return POSITIVE(value) ? value : null
}

export function recordedContainerKind(drink) {
  return CONTAINER_KINDS.includes(drink?.containerKind) ? drink.containerKind : null
}

// 분류와 확인된 용량으로 용기 모양을 고른다. 분류와 용량이 모두 없으면 모양을 추정하지 않는다.
export function containerKind(drink) {
  const recorded = recordedContainerKind(drink)
  if (recorded) return recorded
  const volumeMl = knownMl(drink?.volumeMl) ?? knownMl(drink?.servingMl)
  if (!drink?.category && volumeMl == null) return 'unknown'
  const category = drink?.category || 'other'
  if (category === 'soy') return 'carton'
  if (category === 'energy') return 'can'
  if (category === 'protein') return 'bottle'
  if (category === 'coffee' || category === 'tea') {
    return volumeMl != null && volumeMl >= 500 ? 'bottle' : 'cup'
  }
  if (volumeMl == null) return 'cup'
  if (volumeMl >= 500) return 'bottle'
  if (volumeMl >= 200 && volumeMl <= 355) return 'can'
  return 'cup'
}

// 기록된 용기 모양이 없으면 분류·용량으로 고른 그림은 추정이다.
export function containerKindSource(drink) {
  if (recordedContainerKind(drink)) return 'recorded'
  if (containerKind(drink) === 'unknown') return 'unknown'
  return 'estimated'
}

export function packagingCapacityMl(drink) {
  return knownMl(drink?.volumeMl)
}

export function servingCapacityMl(drink) {
  return knownMl(drink?.servingMl)
}

// 포장 용량이 있으면 그 값을 쓰고, 없으면 제공량을 한 잔 단위로만 쓴다.
export function vesselCapacityMl(drink) {
  return packagingCapacityMl(drink) ?? servingCapacityMl(drink)
}

export function capacityKind(drink) {
  if (packagingCapacityMl(drink) != null) return 'packaging'
  if (servingCapacityMl(drink) != null) return 'serving'
  return null
}

export function drankMlOf({ drankMl, portion, servingMl }) {
  if (knownMl(drankMl)) return drankMl
  if (knownMl(portion) && knownMl(servingMl)) return knownMl(servingMl * portion)
  return null
}

// 확인된 용량이 있을 때만 액체 비율을 계산한다. 한 용기를 넘으면 1보다 클 수 있다.
export function fillRatio(source) {
  const capacityMl = vesselCapacityMl(source)
  const drankMl = drankMlOf(source || {})
  if (capacityMl == null || drankMl == null) return null
  return knownMl(drankMl / capacityMl)
}

export function vesselFillPlan(source, maxShown = 3) {
  const capacityMl = vesselCapacityMl(source)
  const drankMl = drankMlOf(source || {})
  if (capacityMl == null || drankMl == null) {
    return { capacityMl, drankMl, units: [], shown: [], extra: 0, overflow: false }
  }
  const ratio = drankMl / capacityMl
  if (!Number.isFinite(ratio) || ratio <= 0 || ratio > Number.MAX_SAFE_INTEGER) {
    return { capacityMl, drankMl, units: [], shown: [], extra: 0, overflow: drankMl > capacityMl }
  }
  const full = Math.floor(ratio)
  const total = Math.ceil(ratio)
  // 용기 수와 배열 길이를 분리한다. 직접 mL를 크게 입력해도 그림은 최대 3개만 만든다.
  const cap = Number.isInteger(maxShown) ? Math.min(Math.max(maxShown, 0), 3) : 3
  const shown = Array.from({ length: Math.min(total, cap) }, (_, i) =>
    i < full ? 1 : Math.min((drankMl - full * capacityMl) / capacityMl, 1))
  return {
    capacityMl,
    drankMl,
    units: shown,
    shown,
    extra: Math.max(total - shown.length, 0),
    overflow: drankMl > capacityMl,
  }
}

export function sliderMaxMl(drink) {
  const servingMl = knownMl(drink?.servingMl)
  if (servingMl == null) return null
  const volumeMl = knownMl(drink?.volumeMl)
  return knownMl(Math.max(volumeMl ?? 0, servingMl * 2))
}

export function sharedVolumeMaxMl(left, right) {
  const leftMax = sliderMaxMl(left)
  const rightMax = sliderMaxMl(right)
  if (leftMax == null || rightMax == null) return null
  return Math.max(leftMax, rightMax)
}

export function vesselSource(drink, extras = {}) {
  return {
    category: extras.category ?? drink?.category,
    containerKind: extras.containerKind ?? drink?.containerKind,
    volumeMl: extras.volumeMl ?? drink?.volumeMl,
    servingMl: extras.servingMl ?? drink?.servingMl,
    drankMl: extras.drankMl ?? drink?.drankMl,
    portion: extras.portion ?? drink?.portion,
  }
}

export function vesselKindLabel(source) {
  const kind = containerKind(source)
  const label = CONTAINER_LABELS[kind]
  if (containerKindSource(source) === 'estimated') return `추정 ${label}`
  return label
}

export function vesselCaption(source) {
  const kind = vesselKindLabel(source)
  const capacityMl = vesselCapacityMl(source)
  const drankMl = drankMlOf(source || {})
  const pack = capacityKind(source)
  const capacityText = pack === 'packaging' ? `포장 ${capacityMl}mL` : pack === 'serving' ? `제공량 ${capacityMl}mL` : null
  if (capacityMl == null && drankMl == null) return `${kind} · 용량 미확인`
  if (capacityMl == null) return `${kind} · 마신 양 ${drankMl}mL · 용기 용량 미확인`
  if (drankMl == null) return `${kind} · ${capacityText}`
  if (drankMl > capacityMl) {
    const units = drankMl / capacityMl
    const unitText = !Number.isFinite(units) || units > Number.MAX_SAFE_INTEGER
      ? '용기 수 표시 범위 초과'
      : Number.isInteger(units) ? `${units}개 분량` : `${units.toFixed(1)}개 분량`
    return `${kind} · ${drankMl}mL · ${capacityText} 기준 ${unitText}`
  }
  return `${kind} · ${drankMl}mL / ${capacityText}`
}
