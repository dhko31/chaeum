import assert from 'node:assert'
import { readFileSync } from 'node:fs'
import { parseLabelText } from './labelParse.js'
import { drinkFromConfirmedScan, formFromParsed, readScanForm } from './scanDrink.js'

const bottleOcr = parseLabelText(`매일두유 99.9
총 183190 mL
138] 제공량 190 mL
단백질 9 8
당류 18 8
카페인 함량: 표시사항 없음`)
const bottleForm = formFromParsed(bottleOcr)
assert.strictEqual(bottleForm.protein.kind, 'missing')
assert.strictEqual(bottleForm.sugar.kind, 'missing')
assert.strictEqual(bottleForm.caffeine.kind, 'missing')
assert.strictEqual(bottleForm.protein.value, '')
assert.strictEqual(bottleForm.sugar.value, '')
assert.strictEqual(readScanForm(bottleForm).error != null, true)
assert.strictEqual(drinkFromConfirmedScan(bottleForm, bottleForm, 'ocr-bottle', true).error != null, true)
assert.strictEqual(drinkFromConfirmedScan(bottleForm, bottleForm, 'ocr-bottle', false).drink, undefined)

const decimalOcr = parseLabelText(`테스트 음료
총 내용량 190 mL
1회 제공량 190 mL
단백질 9.5 8
당류 28`)
const decimalForm = formFromParsed(decimalOcr)
assert.strictEqual(decimalForm.protein.kind, 'missing')
assert.strictEqual(decimalForm.sugar.kind, 'missing')
assert.notStrictEqual(decimalForm.protein.value, '9.5')
assert.notStrictEqual(decimalForm.sugar.value, '2')
assert.notStrictEqual(decimalForm.sugar.value, '28')
assert.strictEqual(drinkFromConfirmedScan(decimalForm, decimalForm, 'ocr-decimal', true).error != null, true)

const unitOcr = parseLabelText(`테스트 음료
총 내용량 250 mL
단백질 9 mg
당류 4 mL
카페인 80 g`)
const unitForm = formFromParsed(unitOcr)
assert.strictEqual(unitForm.protein.kind, 'missing')
assert.strictEqual(unitForm.sugar.kind, 'missing')
assert.strictEqual(unitForm.caffeine.kind, 'missing')
assert.strictEqual(drinkFromConfirmedScan(unitForm, unitForm, 'ocr-unit', true).error != null, true)

const failedForm = formFromParsed(parseLabelText(''))
assert.strictEqual(drinkFromConfirmedScan(failedForm, failedForm, 'ocr-fail', true).error != null, true)

const edited = {
  ...bottleForm,
  volumeMl: '190',
  protein: { kind: 'exact', value: '9', lessThan: '' },
  sugar: { kind: 'exact', value: '1.8', lessThan: '' },
}
assert.strictEqual(drinkFromConfirmedScan(edited, bottleForm, 'ocr-edit', false).error != null, true)
const confirmed = drinkFromConfirmedScan(edited, bottleForm, 'ocr-edit', true)
assert.strictEqual(confirmed.error, undefined)
assert.strictEqual(confirmed.drink.proteinG, 9)
assert.strictEqual(confirmed.drink.sugarG, 1.8)
assert.strictEqual(confirmed.drink.caffeineMg, null)
assert.strictEqual(confirmed.drink.nutrientFacts.caffeineMg.kind, 'missing')

const scanScreen = readFileSync(new URL('./ScanScreen.jsx', import.meta.url), 'utf8')
const app = readFileSync(new URL('./App.jsx', import.meta.url), 'utf8')
const ocrEngine = readFileSync(new URL('./ocrEngine.js', import.meta.url), 'utf8')
const storage = readFileSync(new URL('./chaeum_storage.js', import.meta.url), 'utf8')

assert.match(scanScreen, /if \(!confirmed\) return setError\('사진과 인식 결과를 확인한 뒤에만 저장할 수 있어요.'\)/)
assert.match(scanScreen, /if \(!confirmed\) return setError\('사진과 인식 결과를 확인한 뒤에만 미리볼 수 있어요.'\)/)
assert.match(scanScreen, /if \(!confirmed\) return setError\('사진과 인식 결과를 확인한 뒤에만 비교할 수 있어요.'\)/)
assert.match(scanScreen, /drinkFromConfirmedScan\(form, parsedForm, undefined, confirmed\)/)
assert.match(scanScreen, /URL\.createObjectURL/)
assert.match(scanScreen, /URL\.revokeObjectURL/)
assert.match(scanScreen, /신뢰도만으로 값을 확정하지 않습니다/)
assert.match(scanScreen, /인식 위치 정보가 없어 사진 위 해당 영역은 표시하지 않습니다/)
assert.doesNotMatch(scanScreen, /localStorage/)
assert.doesNotMatch(scanScreen, /addEntry/)
const scanStart = app.indexOf("hash === '#scan'")
const scanEnd = app.indexOf('  const nearbyType =', scanStart)
assert.ok(scanStart >= 0 && scanEnd > scanStart, 'scan route boundaries')
const scanBlock = app.slice(scanStart, scanEnd)
assert.doesNotMatch(scanBlock, /addEntry/)
assert.match(scanBlock, /onSave=\{\(drink\) => updateDrinks\(\[\.\.\.drinks, drink\]\)\}/)
assert.match(scanBlock, /onPreview=\{openPreview\}/)
assert.doesNotMatch(ocrEngine, /cdn\.jsdelivr|tessdata|https:\/\//)
assert.match(ocrEngine, /tesseract\//)
assert.doesNotMatch(ocrEngine, /localStorage/)
assert.doesNotMatch(storage, /photo|image|blob|scan/i)
assert.doesNotMatch(storage, /fetch\(/)

console.log('scanSafety tests passed')
