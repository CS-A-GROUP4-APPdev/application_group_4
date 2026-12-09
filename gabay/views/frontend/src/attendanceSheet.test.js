// Run with: npm test   (uses Node's built-in test runner, nothing to install)
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { countMarks, isDirty, marksFrom, markTheRest, plural, prettyDate, toRecords, todayISO } from './attendanceSheet.js'

const roster = [
  { id: 1, status: 'absent' },
  { id: 2, status: null },
  { id: 3, status: null },
]

test('marks start from what the server already recorded', () => {
  assert.deepEqual(marksFrom(roster), { 1: 'absent' })
})

test('counts every status and the students not marked yet', () => {
  assert.deepEqual(countMarks(roster, { 1: 'absent', 2: 'late' }), { present: 0, absent: 1, late: 1, excused: 0, unmarked: 1 })
})

test('dirty only when the screen differs from the server', () => {
  assert.equal(isDirty(roster, marksFrom(roster)), false)
  assert.equal(isDirty(roster, { 1: 'absent', 2: 'present' }), true)
  assert.equal(isDirty(roster, { 2: 'late' }), true) // student 1 lost their mark
})

test('"mark the rest present" never overwrites a student who is already marked', () => {
  assert.deepEqual(markTheRest(roster, { 1: 'absent', 2: 'late' }), { 1: 'absent', 2: 'late', 3: 'present' })
})

test('only marked students are sent, in roster order', () => {
  assert.deepEqual(toRecords(roster, { 3: 'excused', 1: 'absent' }), [
    { student: 1, status: 'absent' },
    { student: 3, status: 'excused' },
  ])
  assert.deepEqual(toRecords(roster, {}), [])
})

test('today is the local date, not the UTC date', () => {
  assert.equal(todayISO(new Date(2026, 11, 8, 7, 0)), '2026-12-08') // 7 a.m. local on 8 Dec
  assert.equal(todayISO(new Date(2026, 0, 5)), '2026-01-05')
})

test('dates and counts read naturally', () => {
  const text = prettyDate('2026-12-08') // the order of day and month depends on the browser's locale
  for (const part of ['8', 'Dec', '2026']) assert.ok(text.includes(part), text)
  assert.equal(plural(1, 'student'), '1 student')
  assert.equal(plural(24, 'student'), '24 students')
})
