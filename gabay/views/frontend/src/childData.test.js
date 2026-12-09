// Run with: npm test   (uses Node's built-in test runner, nothing to install)
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildAttendanceSummary, buildGradeSummary, gradeLabel, neededLabel, neededToPass } from './childData.js'

const grade = (subject, quarter, score, highest = 100) => ({
  subject, quarter, component: 'quiz', title: '', score: String(score), highest_possible_score: String(highest),
})

test('a quarter grade is the average of the item percentages', () => {
  const { subjects } = buildGradeSummary([grade('Math', 2, '40.00', '50.00'), grade('Math', 2, '45.00', '60.00')])
  assert.equal(subjects[0].quarters[2], 78) // (80 + 75) / 2 = 77.5, rounds to 78
})

test('trend, change and the general average use the two latest quarters', () => {
  const s = buildGradeSummary([
    grade('English', 1, 84), grade('English', 2, 86),
    grade('Math', 1, 80), grade('Math', 2, 72),
  ])
  assert.equal(s.currentQuarter, 2)
  assert.equal(s.average, 79) // (86 + 72) / 2
  assert.equal(s.change, -3) // 79 now vs 82 before
  assert.deepEqual(s.subjects.map((x) => [x.name, x.trend]), [['English', 'up'], ['Math', 'down']])
  assert.equal(s.mostImproved.name, 'English')
})

test('one quarter only: no trend and no change, but still an average', () => {
  const s = buildGradeSummary([grade('Math', 2, 80)])
  assert.equal(s.currentQuarter, 2)
  assert.equal(s.average, 80)
  assert.equal(s.change, null)
  assert.equal(s.subjects[0].trend, null)
  assert.equal(s.mostImproved, null)
})

test('no grades gives an empty summary', () => {
  assert.deepEqual(buildGradeSummary([]), { subjects: [], currentQuarter: null, average: null, change: null, mostImproved: null })
})

test('needed to pass: average still needed in the quarters left, for a yearly 75', () => {
  assert.equal(neededToPass({ 1: 80, 2: 80 }), 70) // (300 - 160) / 2
  assert.equal(neededToPass({ 1: 80, 2: 80, 3: 80, 4: 80 }), null) // year is over
  assert.equal(neededLabel(70), '70')
  assert.equal(neededLabel(70.2), '71') // never promise less than is needed
  assert.equal(neededLabel(-5), 'Already passing')
  assert.equal(neededLabel(101), 'Not reachable')
  assert.equal(neededLabel(null), '—')
})

test('attendance: worst status of the day, rate over recorded periods, newest month only', () => {
  const rows = [
    { date: '2026-12-05', period: 1, status: 'present' },
    { date: '2026-12-05', period: 2, status: 'late' },
    { date: '2026-12-04', period: 1, status: 'absent' },
    { date: '2026-12-04', period: 2, status: 'present' },
    { date: '2026-11-30', period: 1, status: 'absent' }, // an older month: counts in the rate, not in the calendar
  ]
  const a = buildAttendanceSummary(rows)
  assert.deepEqual([a.year, a.month], [2026, 11]) // month is 0-based, like Date
  assert.deepEqual(a.days, { 5: 'late', 4: 'absent' })
  assert.equal(a.absences, 1)
  assert.equal(a.lates, 1)
  assert.equal(a.rate, 60) // 3 of 5 periods attended (present or late)
})

test('attendance: no records gives null, unknown student never invents data', () => {
  assert.equal(buildAttendanceSummary([]), null)
})

test('grade level 13 is shown as College', () => {
  assert.equal(gradeLabel(7), 'Grade 7')
  assert.equal(gradeLabel(13), 'College')
})
