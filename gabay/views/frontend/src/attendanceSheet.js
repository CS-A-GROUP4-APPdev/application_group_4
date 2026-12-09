// The logic behind the attendance screen: what is marked, what changed, what to send.
// Plain functions, no React and no fetching, so they are easy to test.

export const STATUSES = [
  { value: 'present', label: 'Present', short: 'P' },
  { value: 'absent', label: 'Absent', short: 'A' },
  { value: 'late', label: 'Late', short: 'L' },
  { value: 'excused', label: 'Excused', short: 'E' },
]

// students: [{ id, status }] as the server sent them. marks: { [studentId]: status } as shown on screen.
export const marksFrom = (students) =>
  Object.fromEntries(students.filter((s) => s.status).map((s) => [s.id, s.status]))

export function countMarks(students, marks) {
  const counts = { present: 0, absent: 0, late: 0, excused: 0, unmarked: 0 }
  for (const s of students) {
    const status = marks[s.id]
    if (status in counts) counts[status] += 1
    else counts.unmarked += 1
  }
  return counts
}

// True when the screen differs from what the server has.
export const isDirty = (students, marks) => students.some((s) => (marks[s.id] ?? null) !== (s.status ?? null))

// Give everyone who is not marked yet the same status. Students already marked are left alone.
export function markTheRest(students, marks, status = 'present') {
  const next = { ...marks }
  for (const s of students) if (!next[s.id]) next[s.id] = status
  return next
}

// What the server needs: one entry per marked student. Unmarked students are left out.
export const toRecords = (students, marks) =>
  students.filter((s) => marks[s.id]).map((s) => ({ student: s.id, status: marks[s.id] }))

// Today's date as YYYY-MM-DD in the user's own time zone (toISOString would use UTC and can be a day off).
export function todayISO(now = new Date()) {
  const pad = (n) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

export function prettyDate(iso) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-PH', { day: 'numeric', month: 'short', year: 'numeric' })
}

export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`
