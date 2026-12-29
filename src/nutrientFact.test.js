import assert from 'node:assert'
import {
  convertFact, displayAmount, exactFact, factFromStored, factText, lessThanFact, missingFact,
  notDetectedFact, numericFromFact, scaleFact,
} from './nutrientFact.js'

assert.strictEqual(factText(exactFact(0, 'g', 250), 'g'), '0g')
assert.strictEqual(factText(missingFact('mg', 190), 'mg'), '미입력')
assert.strictEqual(factText(notDetectedFact('mg', 1000), 'mg'), '불검출')
assert.strictEqual(factText(lessThanFact(1, 'g', 100), 'g'), '1g 미만')

assert.strictEqual(numericFromFact(exactFact(20, 'g', 250)), 20)
assert.strictEqual(numericFromFact(notDetectedFact('mg', 1000)), 0)
assert.strictEqual(numericFromFact(lessThanFact(1, 'g', 100)), null)
assert.strictEqual(numericFromFact(missingFact('g', 100)), null)

assert.strictEqual(factFromStored(null, null, 'g', 100).kind, 'missing')
assert.strictEqual(factFromStored(0, null, 'g', 250).kind, 'exact')
assert.strictEqual(factFromStored(0, notDetectedFact('mg', 1000), 'mg', 1000).kind, 'notDetected')
assert.strictEqual(factFromStored(null, lessThanFact(1, 'g', 100), 'g', 100).kind, 'lessThan')

const converted = convertFact(exactFact(300, 'mg', 1000), 1000, 100)
assert.strictEqual(converted.value, 30)
assert.strictEqual(converted.basisMl, 100)
assert.strictEqual(scaleFact(lessThanFact(1, 'g', 100), 10).lessThan, 10)
assert.strictEqual(numericFromFact(scaleFact(lessThanFact(1, 'g', 100), 10)), null)
assert.notStrictEqual(factText(scaleFact(lessThanFact(1, 'g', 100), 0.01), 'g'), '0g 미만')
assert.strictEqual(displayAmount(4.7368), 4.7)

console.log('영양정보 표시 테스트 통과')
