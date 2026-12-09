// Turns what the API returns (students, grade items, attendance rows) into what the dashboard shows.
// Plain functions, no fetching and no React, so they are easy to test.

export const QUARTERS = [1, 2, 3, 4]
// Placeholders until the school's grading rules are agreed (see the README):
//  - a quarter grade is the average of that subject's item percentages (score / highest possible score);
//  - the final grade is the average of the four quarters, and 75 is passing.
export const PASSING_GRADE = 75
export const COLLEGE = 13

const round = (n) => Math.round(n)
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length

export const fullName = (s) => `${s.first_name} ${s.last_name}`
export const gradeLabel = (level) => (level === COLLEGE ? 'College' : `Grade ${level}`)

function directionOf(from, to) {
  if (to > from) return 'up'
  if (to < from) return 'down'
  return 'flat'
}

// Average still needed in the quarters not graded yet to reach PASSING_GRADE for the year.
export function neededToPass(quarterGrades) {
  const done = Object.values(quarterGrades)
  const left = QUARTERS.length - done.length
  if (left <= 0) return null
  return (PASSING_GRADE * QUARTERS.length - done.reduce((a, b) => a + b, 0)) / left
}

export function neededLabel(needed) {
  if (needed === null || needed === undefined) return '—'
  if (needed <= 0) return 'Already passing'
  if (needed > 100) return 'Not reachable'
  return String(Math.ceil(needed))
}

/**
 * grades: the array from /api/students/<id>/grades/.
 * Returns { subjects, currentQuarter, average, change, mostImproved }.
 * subjects[i] = { name, quarters: {1: 84, 2: 86}, latest, trend: 'up'|'down'|'flat'|null, needed }
 */
export function buildGradeSummary(grades) {
  const bySubject = new Map() // subject -> quarter -> [percentages]
  for (const g of grades) {
    const pct = (Number(g.score) / Number(g.highest_possible_score)) * 100
    if (!Number.isFinite(pct)) continue
    if (!bySubject.has(g.subject)) bySubject.set(g.subject, {})
    const byQuarter = bySubject.get(g.subject)
    ;(byQuarter[g.quarter] ??= []).push(pct)
  }

  const subjects = [...bySubject]
    .map(([name, byQuarter]) => {
      const quarters = {}
      for (const q of QUARTERS) if (byQuarter[q]) quarters[q] = round(mean(byQuarter[q]))
      const done = Object.keys(quarters).map(Number).sort((a, b) => a - b)
      const last = done[done.length - 1]
      const before = done[done.length - 2]
      return {
        name,
        quarters,
        latest: quarters[last],
        trend: before === undefined ? null : directionOf(quarters[before], quarters[last]),
        change: before === undefined ? null : quarters[last] - quarters[before],
        needed: neededToPass(quarters),
      }
    })
    .sort((a, b) => a.name.localeCompare(b.name))

  const withData = (q) => subjects.filter((s) => s.quarters[q] !== undefined)
  const currentQuarter = Math.max(0, ...QUARTERS.filter((q) => withData(q).length)) || null

  let average = null
  let change = null
  if (currentQuarter) {
    const now = withData(currentQuarter)
    average = round(mean(now.map((s) => s.quarters[currentQuarter])))
    const earlier = QUARTERS.filter((q) => q < currentQuarter && withData(q).length).pop()
    const both = earlier ? now.filter((s) => s.quarters[earlier] !== undefined) : []
    if (both.length) {
      change = round(mean(both.map((s) => s.quarters[currentQuarter]))) - round(mean(both.map((s) => s.quarters[earlier])))
    }
  }

  const improved = subjects.filter((s) => s.change > 0).sort((a, b) => b.change - a.change)
  return { subjects, currentQuarter, average, change, mostImproved: improved[0] ?? null }
}

const SEVERITY = ['absent', 'late', 'excused', 'present'] // a day shows the worst status of its periods

/**
 * records: the array from /api/students/<id>/attendance/ (one row per subject and period).
 * Returns null when there are no records, else
 * { year, month (0-11), days: {day: status}, rate, absences, lates } for the month of the newest record.
 */
export function buildAttendanceSummary(records) {
  if (!records.length) return null

  const byDate = new Map()
  let attended = 0
  for (const r of records) {
    if (r.status === 'present' || r.status === 'late') attended += 1
    const seen = byDate.get(r.date)
    if (seen === undefined || SEVERITY.indexOf(r.status) < SEVERITY.indexOf(seen)) byDate.set(r.date, r.status)
  }

  const newest = [...byDate.keys()].sort().pop() // "YYYY-MM-DD" sorts correctly as text
  const [year, month] = newest.split('-').map(Number)
  const days = {}
  for (const [date, status] of byDate) {
    const [y, m, d] = date.split('-').map(Number) // split by hand: new Date("2026-12-06") would shift with the time zone
    if (y === year && m === month) days[d] = status
  }
  const statuses = Object.values(days)

  return {
    year,
    month: month - 1,
    days,
    rate: round((attended / records.length) * 100),
    absences: statuses.filter((s) => s === 'absent').length,
    lates: statuses.filter((s) => s === 'late').length,
  }
}
