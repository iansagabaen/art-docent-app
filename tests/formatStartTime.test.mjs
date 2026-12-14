// Run with: node tests/formatStartTime.test.mjs
import assert from 'node:assert/strict'
import { formatStartTime } from '../src/lib/startTime.js'

const cases = [
  ['range with parenthetical', '10:30 AM - 12:00 PM (90 min)', '10:30 AM'],
  ['range with parenthetical (75 min)', '10:35 AM - 11:50 AM (75 min)', '10:35 AM'],
  ['no-space hyphen', '10:30 AM-12:00 PM', '10:30 AM'],
  ['en dash', '10:30 AM – 12:00 PM', '10:30 AM'],
  ['em dash', '10:30 AM — 12:00 PM', '10:30 AM'],
  ['" to "', '10:30 AM to 12:00 PM', '10:30 AM'],
  ['" TO " uppercase', '1:15 PM TO 2:30 PM', '1:15 PM'],
  ['single time', '10:30 AM', '10:30 AM'],
  ['single time with note', '10:30 AM (90 min)', '10:30 AM'],
  ['no period on first part', '10:30-12:00 PM', '10:30-12:00 PM'],
  ['noon', 'noon', 'noon'],
  ['empty string', '', ''],
  ['whitespace only', '   ', ''],
  ['undefined', undefined, ''],
  ['null', null, ''],
]

let failed = 0
for (const [name, input, expected] of cases) {
  try {
    assert.equal(formatStartTime(input), expected)
    console.log(`ok   - ${name}: ${JSON.stringify(input)} -> ${JSON.stringify(expected)}`)
  } catch (e) {
    failed++
    console.log(`FAIL - ${name}: ${JSON.stringify(input)} -> got ${JSON.stringify(formatStartTime(input))}, expected ${JSON.stringify(expected)}`)
  }
}
console.log(`\n${cases.length - failed}/${cases.length} passed`)
if (failed) process.exit(1)
