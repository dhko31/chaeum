import assert from 'node:assert/strict'
import {
  capacityKind, containerKind, containerKindSource, fillRatio, sharedVolumeMaxMl, sliderMaxMl,
  vesselCapacityMl, vesselCaption, vesselFillPlan,
} from './containerViz.js'
import { formatCompareDelta, compareByVolume } from './chaeum_core.js'

assert.equal(containerKind({ category: 'soy', servingMl: 190 }), 'carton')
assert.equal(containerKind({ category: 'soy', volumeMl: 950, servingMl: 200 }), 'carton')
assert.equal(containerKind({ category: 'energy', servingMl: 250 }), 'can')
assert.equal(containerKind({ category: 'protein', servingMl: 250 }), 'bottle')
assert.equal(containerKind({ category: 'coffee', servingMl: 250 }), 'cup')
assert.equal(containerKind({ category: 'coffee', volumeMl: 1000, servingMl: 100 }), 'bottle')
assert.equal(containerKind({ category: 'tea', volumeMl: 1000, servingMl: 1000 }), 'bottle')
assert.equal(containerKind({ category: 'other' }), 'cup')
assert.equal(containerKind({}), 'unknown')
assert.equal(containerKind({ containerKind: 'can', category: 'soy' }), 'can')
assert.equal(containerKindSource({ category: 'soy', servingMl: 190 }), 'estimated')
assert.equal(containerKindSource({ containerKind: 'carton', volumeMl: 190 }), 'recorded')
assert.equal(containerKindSource({}), 'unknown')
assert.equal(vesselCaption({ drankMl: 250 }), '용기 · 마신 양 250mL · 용기 용량 미확인')

assert.equal(vesselCapacityMl({ servingMl: 190 }), 190)
assert.equal(vesselCapacityMl({ volumeMl: 950, servingMl: 200 }), 950)
assert.equal(vesselCapacityMl({}), null)
assert.equal(capacityKind({ volumeMl: 190, servingMl: 190 }), 'packaging')
assert.equal(capacityKind({ servingMl: 190 }), 'serving')
assert.equal(capacityKind({}), null)

assert.equal(fillRatio({ servingMl: 250, drankMl: 125 }), 0.5)
assert.equal(fillRatio({ volumeMl: 1000, servingMl: 100, drankMl: 100 }), 0.1)
assert.equal(fillRatio({ servingMl: 190, portion: 1 }), 1)
assert.equal(fillRatio({ servingMl: 190, portion: 2 }), 2)
assert.equal(fillRatio({ portion: 1 }), null)
assert.equal(fillRatio({ servingMl: 190 }), null)

const twoServings = vesselFillPlan({ category: 'soy', servingMl: 190, drankMl: 380 })
assert.deepEqual(twoServings.units, [1, 1])
assert.equal(twoServings.overflow, true)
const oneAndHalf = vesselFillPlan({ volumeMl: 1000, servingMl: 100, drankMl: 1200 })
assert.equal(oneAndHalf.units.length, 2)
assert.equal(oneAndHalf.units[0], 1)
assert.equal(oneAndHalf.units[1], 0.2)

assert.equal(sliderMaxMl({ servingMl: 190 }), 380)
assert.equal(sliderMaxMl({ volumeMl: 1000, servingMl: 100 }), 1000)
assert.equal(sliderMaxMl({ volumeMl: 190, servingMl: 190 }), 380)
assert.equal(sliderMaxMl({}), null)
assert.equal(sharedVolumeMaxMl({ servingMl: 190 }, { servingMl: 200 }), 400)
assert.equal(sharedVolumeMaxMl({ servingMl: 190 }, { servingMl: null }), null)

assert.equal(vesselCaption({ category: 'soy', servingMl: 190, drankMl: 95 }), '추정 종이팩 · 95mL / 제공량 190mL')
assert.equal(vesselCaption({ category: 'soy', volumeMl: 190, servingMl: 190, drankMl: 95 }), '추정 종이팩 · 95mL / 포장 190mL')
assert.equal(vesselCaption({ category: 'soy', servingMl: 190, drankMl: 380 }), '추정 종이팩 · 380mL · 제공량 190mL 기준 2개 분량')
assert.equal(vesselCaption({ containerKind: 'carton', volumeMl: 190, drankMl: 190 }), '종이팩 · 190mL / 포장 190mL')
assert.equal(vesselCaption({ category: 'other' }), '추정 컵 · 용량 미확인')

const sameVolume = compareByVolume(
  { name: '소용량', proteinG: 9, sugarG: 1.8, caffeineMg: 0, servingMl: 190 },
  { name: '대용량', proteinG: 9.5, sugarG: 2, caffeineMg: 0, servingMl: 200 },
  100,
)
assert.notEqual(sameVolume.nutrients.protein.delta, 0)
assert.equal(formatCompareDelta(sameVolume.nutrients.protein, 'g'), '표시 정밀도 미만')

// 실제로 그리는 용기만 할당한다. 초대량·오버플로에도 무한 루프가 없다.
const huge = vesselFillPlan({ servingMl: 190, drankMl: 190 * 1e12 })
assert.deepEqual(huge.shown, [1, 1, 1])
assert.equal(huge.units.length, 3)
assert.equal(huge.extra, 1e12 - 3)
assert.equal(vesselFillPlan({ servingMl: Number.MIN_VALUE, drankMl: Number.MAX_VALUE }).shown.length, 0)
assert.equal(vesselFillPlan({ servingMl: 1, drankMl: 500 }, 1000000).shown.length, 3)
assert.equal(fillRatio({ servingMl: Number.MAX_VALUE, portion: 2 }), null)

console.log('containerViz tests passed')
