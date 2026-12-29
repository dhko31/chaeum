import assert from 'node:assert'
import { parseLabelText } from './labelParse.js'

const bottle = parseLabelText(`매일두유 99.9
영양정보
총 내용량 190 mL
1회 제공량 190 mL
단백질 9 g
당류 1.8 g
지방 3.6 g
나트륨 75 mg
카페인 함량: 표시사항 없음`)

assert.strictEqual(bottle.name, '매일두유 99.9')
assert.strictEqual(bottle.volumeMl, 190)
assert.strictEqual(bottle.servingMl, 190)
assert.strictEqual(bottle.nutritionBasis, 'serving')
assert.strictEqual(bottle.protein.fact.kind, 'exact')
assert.strictEqual(bottle.protein.fact.value, 9)
assert.strictEqual(bottle.sugar.fact.value, 1.8)
assert.strictEqual(bottle.caffeine.fact.kind, 'missing')
assert.strictEqual(bottle.caffeine.fact.value, null)

const per100 = parseLabelText(`바리스타룰스 원데이 아메리카노
영양정보
총 내용량 1000 mL
100 mL당
단백질 1 g 미만
당류 0 g
카페인 함량 1000 mL당 300 mg`)

assert.strictEqual(per100.nutritionBasis, 'per100')
assert.strictEqual(per100.nutritionBasisMl, 100)
assert.strictEqual(per100.volumeMl, 1000)
assert.strictEqual(per100.protein.fact.kind, 'lessThan')
assert.strictEqual(per100.protein.fact.lessThan, 1)
assert.strictEqual(per100.sugar.fact.kind, 'exact')
assert.strictEqual(per100.sugar.fact.value, 0)
assert.strictEqual(per100.caffeine.fact.value, 300)
assert.strictEqual(per100.caffeine.basisMl, 1000)

const serving = parseLabelText(`매일두유 99.9 플레인 저당두유
총 내용량 950 mL
1회 제공량 200 mL
단백질 9.5 g
당류 2 g
카페인 불검출`)

assert.strictEqual(serving.volumeMl, 950)
assert.strictEqual(serving.servingMl, 200)
assert.strictEqual(serving.nutritionBasis, 'serving')
assert.strictEqual(serving.protein.fact.value, 9.5)
assert.strictEqual(serving.sugar.fact.value, 2)
assert.strictEqual(serving.caffeine.fact.kind, 'notDetected')
assert.strictEqual(serving.caffeine.fact.value, 0)

const noCaffeine = parseLabelText(`테스트 음료
총 내용량 250 mL
단백질 10 g
당류 4 g`)
assert.strictEqual(noCaffeine.caffeine.fact.kind, 'missing')
assert.strictEqual(noCaffeine.caffeine.fact.value, null)

const unitMix = parseLabelText(`테스트 음료
단백질 9 mg
당류 4 mL
카페인 80 g`)
assert.strictEqual(unitMix.protein.fact.kind, 'missing')
assert.strictEqual(unitMix.sugar.fact.kind, 'missing')
assert.strictEqual(unitMix.caffeine.fact.kind, 'missing')
assert.strictEqual(unitMix.protein.status, 'unrecognized')

const bottleOcr = parseLabelText(`매일두유 99.9

영양정보

총 183190 mL

138] 제공량 190 mL
단백질 9 8

당류 18 8

지방 3.6 8

나트륨 75 mg

카페인 함량: 표시사항 없음`)

assert.strictEqual(bottleOcr.name, '매일두유 99.9')
assert.strictEqual(bottleOcr.volumeMl, null)
assert.strictEqual(bottleOcr.servingMl, 190)
assert.strictEqual(bottleOcr.protein.fact.kind, 'missing')
assert.strictEqual(bottleOcr.sugar.fact.kind, 'missing')
assert.strictEqual(bottleOcr.protein.status, 'unrecognized')
assert.strictEqual(bottleOcr.caffeine.fact.value, null)

const per100Ocr = parseLabelText(`바리스타룰스 원데이 아메리카노
영양정보

총내용량1000 mL

100 ㅁ[당

단백질 18 미만

당류 08

지방 08

나트륨 10 mg

카페인 함량 1000 ㅁㅠㄴ당 300 mg`)

assert.strictEqual(per100Ocr.volumeMl, 1000)
assert.strictEqual(per100Ocr.nutritionBasis, null)
assert.strictEqual(per100Ocr.protein.fact.kind, 'missing')
assert.strictEqual(per100Ocr.sugar.fact.kind, 'missing')
assert.strictEqual(per100Ocr.caffeine.fact.value, 300)
assert.strictEqual(per100Ocr.caffeine.basisMl, null)

const servingOcr = parseLabelText(`매일두유 99.9 플레인 저당두유
영양정보

총 내용량 950 mL

1회 제공량 200 mL

단백질 9.5 8

당류 28

지방 3.4 8

나트륨 80 mg

카페인 불검출`)

assert.strictEqual(servingOcr.protein.fact.kind, 'missing')
assert.strictEqual(servingOcr.sugar.fact.kind, 'missing')
assert.strictEqual(servingOcr.caffeine.fact.kind, 'notDetected')

const tiltedOcr = parseLabelText(`으
개일두유 99.9
총 내용량 190 ㅁㄴ
이 제공량1909
단백질 9 8
2188
카페인 함량 BE`)

assert.strictEqual(tiltedOcr.volumeMl, null)
assert.strictEqual(tiltedOcr.servingMl, null)
assert.strictEqual(tiltedOcr.protein.fact.kind, 'missing')
assert.strictEqual(tiltedOcr.sugar.fact.kind, 'missing')
assert.strictEqual(tiltedOcr.caffeine.fact.kind, 'missing')

const failedOcr = parseLabelText('')
assert.strictEqual(failedOcr.name, null)
assert.strictEqual(failedOcr.volumeMl, null)
assert.strictEqual(failedOcr.servingMl, null)
assert.strictEqual(failedOcr.protein.fact.kind, 'missing')
assert.strictEqual(failedOcr.sugar.fact.kind, 'missing')
assert.strictEqual(failedOcr.caffeine.fact.kind, 'missing')
assert.strictEqual(failedOcr.protein.fact.value, null)
assert.strictEqual(failedOcr.sugar.fact.value, null)
assert.strictEqual(failedOcr.caffeine.fact.value, null)

const decimalLoss = parseLabelText(`테스트 음료
총 내용량 190 mL
1회 제공량 190 mL
단백질 9.5 8
당류 18 8
카페인 75 8`)
assert.strictEqual(decimalLoss.protein.fact.kind, 'missing')
assert.strictEqual(decimalLoss.sugar.fact.kind, 'missing')
assert.strictEqual(decimalLoss.caffeine.fact.kind, 'missing')
assert.notStrictEqual(decimalLoss.protein.fact.value, 9.5)
assert.notStrictEqual(decimalLoss.sugar.fact.value, 1.8)
assert.notStrictEqual(decimalLoss.sugar.fact.value, 18)
assert.strictEqual(decimalLoss.protein.status, 'unrecognized')
assert.strictEqual(decimalLoss.sugar.status, 'unrecognized')

const droppedDecimal = parseLabelText(`테스트 음료
단백질 18 미만
당류 08
당류 28`)
assert.strictEqual(droppedDecimal.protein.fact.kind, 'missing')
assert.notStrictEqual(droppedDecimal.protein.fact.lessThan, 1)
assert.strictEqual(droppedDecimal.sugar.fact.kind, 'missing')
assert.notStrictEqual(droppedDecimal.sugar.fact.value, 0)
assert.notStrictEqual(droppedDecimal.sugar.fact.value, 2)

const unitError = parseLabelText(`테스트 음료
단백질 9 8
당류 4 mg
카페인 80 g
총 내용량 190 8`)
assert.strictEqual(unitError.protein.fact.kind, 'missing')
assert.strictEqual(unitError.sugar.fact.kind, 'missing')
assert.strictEqual(unitError.caffeine.fact.kind, 'missing')
assert.strictEqual(unitError.volumeMl, null)
assert.strictEqual(unitError.protein.status, 'unrecognized')

const adjacent = parseLabelText('단백질 9 8 당류 1.8 g')
assert.strictEqual(adjacent.protein.fact.kind, 'missing')
assert.notStrictEqual(adjacent.protein.fact.value, 1.8)
assert.strictEqual(adjacent.protein.status, 'unrecognized')
assert.strictEqual(adjacent.sugar.fact.kind, 'exact')
assert.strictEqual(adjacent.sugar.fact.value, 1.8)

// 제품명에 '단백질'이 있어도 표의 단백질을 읽는다.
const proteinName = parseLabelText('셀렉스 단백질 음료\n총 내용량 250 mL\n당류 3.5 g 4%\n단백질 20 g 36%')
assert.strictEqual(proteinName.name, '셀렉스 단백질 음료')
assert.strictEqual(proteinName.protein.fact.value, 20)
const nameWithVolume = parseLabelText('고단백질 음료 250 mL\n단백질 20 g')
assert.strictEqual(nameWithVolume.protein.fact.value, 20)

// 표의 숫자가 깨졌으면 비워 두고 이유를 알려 준다.
const brokenProtein = parseLabelText('셀렉스 단백질 음료\n총 내용량 250 mL\n단백질 208 36%')
assert.strictEqual(brokenProtein.protein.fact.value, null)
assert.ok(brokenProtein.warnings.some((w) => w.startsWith('단백질 숫자나 단위')))

// 앞면 문구와 표의 값이 다르면 어느 쪽인지 고르지 않는다.
const conflict = parseLabelText('단백질 20 g 함유\n100 mL당\n단백질 8 g')
assert.strictEqual(conflict.protein.fact.value, null)
assert.strictEqual(conflict.protein.status, 'unrecognized')

console.log('labelParse tests passed')
