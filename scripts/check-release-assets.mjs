import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const root = resolve('dist')
const index = readFileSync(resolve(root, 'index.html'), 'utf8')
const links = [...index.matchAll(/(?:src|href)="([^"]+)"/g)].map((match) => match[1])
assert.ok(links.some((url) => url.endsWith('.js')))
for (const link of links) {
  assert.ok(link.startsWith('./'), `relative path required: ${link}`)
  assert.ok(existsSync(resolve(root, link)), `asset missing: ${link}`)
}
assert.ok(index.includes('<title>단카당'))
for (const asset of ['app-icon.png', 'favicon.png', 'apple-touch-icon.png']) {
  assert.deepEqual(readFileSync(resolve(root, 'brand', asset)), readFileSync(resolve('public', 'brand', asset)))
}
const assets = [
  'worker.min.js', 'worker.min.js.LICENSE.txt', 'tesseract-js.LICENSE.md', 'tesseract-js-core.LICENSE',
  'kor.traineddata', 'eng.traineddata',
  ...['lstm', 'simd-lstm', 'relaxedsimd-lstm'].flatMap((kind) =>
    [`tesseract-core-${kind}.wasm`, `tesseract-core-${kind}.wasm.js`]),
]
for (const asset of assets) {
  assert.deepEqual(readFileSync(resolve(root, 'tesseract', asset)), readFileSync(resolve('public', 'tesseract', asset)))
}
console.log('Pages 상대 경로 및 로컬 OCR 자산·고지 복사 검증 통과')
