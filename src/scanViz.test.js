import assert from 'node:assert/strict'
import { ocrProgressLabel, ocrStageFromStatus } from './ocrProgress.js'
import { locateLabelRegions } from './ocrRegions.js'

assert.equal(ocrStageFromStatus('loading tesseract core'), 'engine')
assert.equal(ocrStageFromStatus('loading language traineddata'), 'language')
assert.equal(ocrStageFromStatus('recognizing text'), 'recognize')
assert.equal(ocrProgressLabel({ status: 'recognizing text', progress: 0.42 }), '글자 인식 42%')
assert.equal(ocrProgressLabel({ status: 'initializing api' }), '인식 엔진 불러오기')

assert.deepEqual(locateLabelRegions([], 100, 100), {})
assert.deepEqual(locateLabelRegions([{ text: '단백질' }], 100, 100), {})

const regions = locateLabelRegions([
  { text: '단백질', bbox: { x0: 10, y0: 20, x1: 40, y1: 32 } },
  { text: '9g', bbox: { x0: 50, y0: 20, x1: 70, y1: 32 } },
  { text: '카페인', bbox: { x0: 10, y0: 50, x1: 42, y1: 62 } },
  { text: '제', bbox: { x0: 10, y0: 80, x1: 20, y1: 92 } },
  { text: '공', bbox: { x0: 20, y0: 80, x1: 30, y1: 92 } },
  { text: '량', bbox: { x0: 30, y0: 80, x1: 42, y1: 92 } },
  { text: '190mL', bbox: { x0: 50, y0: 80, x1: 88, y1: 92 } },
], 100, 100)

assert.ok(regions.protein)
assert.equal(regions.protein.x, 0.1)
assert.ok(regions.protein.width > 0.5)
assert.ok(regions.caffeine)
assert.ok(regions.servingMl)
assert.equal(regions.sugar, undefined)

console.log('scanViz tests passed')
