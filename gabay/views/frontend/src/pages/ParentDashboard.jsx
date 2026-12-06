import { useEffect, useState } from 'react'
import ParentNavbar from '../components/ParentNavbar.jsx'
import TrendChart from '../components/TrendChart.jsx'
import AttendanceCalendar from '../components/AttendanceCalendar.jsx'
import { get, isSessionError } from '../api.js'
import { useAuth } from '../AuthContext.jsx'
import { QUARTERS, buildAttendanceSummary, buildGradeSummary, fullName, gradeLabel, neededLabel } from '../childData.js'

function Trend({ direction }) {
  if (direction === 'up') return <span className="trend-up">▲ Up</span>
  if (direction === 'down') return <span className="trend-down">▼ Down</span>
  if (direction === 'flat') return <span className="trend-flat">● Steady</span>
  return <span className="text-muted">—</span>
}

const signed = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n)

// What the parent may celebrate, taken only from the real records.
function goodNews(grades, attendance, monthName) {
  if (grades.mostImproved) {
    const { name, change } = grades.mostImproved
    return `${name} went up ${change} point${change === 1 ? '' : 's'}, the most improved subject.`
  }
  if (attendance && attendance.absences === 0) return `No absences in ${monthName}.`
  return null
}

export default function ParentDashboard() {
  const { user, signOut, expire } = useAuth()
  const [students, setStudents] = useState(null) // null = still loading
  const [childId, setChildId] = useState(null)
  const [records, setRecords] = useState(null) // { id, grades, attendance } of the child on screen
  const [error, setError] = useState('')

  // 1. The children this parent may see. The server decides; the app never asks for anyone else.
  useEffect(() => {
    let live = true
    get('/api/students/')
      .then((list) => {
        if (!live) return
        setStudents(list)
        setChildId(list[0]?.id ?? null)
      })
      .catch((err) => {
        if (!live) return
        if (isSessionError(err)) expire()
        else setError(err.message)
      })
    return () => {
      live = false
    }
  }, [expire])

  // 2. That child's grades and attendance.
  useEffect(() => {
    if (childId === null) return
    let live = true
    Promise.all([get(`/api/students/${childId}/grades/`), get(`/api/students/${childId}/attendance/`)])
      .then(([grades, attendance]) => {
        if (live) setRecords({ id: childId, grades, attendance })
      })
      .catch((err) => {
        if (!live) return
        if (isSessionError(err)) expire()
        else setError(err.message)
      })
    return () => {
      live = false
    }
  }, [childId, expire])

  const kids = (students ?? []).map((s) => ({ id: s.id, name: fullName(s), grade: gradeLabel(s.grade_level) }))
  const child = students?.find((s) => s.id === childId)
  const ready = records !== null && records.id === childId

  const navbar = (
    <ParentNavbar
      kids={kids} childId={childId} onChildChange={setChildId}
      parentName={user?.name ?? 'Parent'} onLogout={signOut}
    />
  )

  if (error) {
    return (
      <>
        {navbar}
        <main className="container-xl py-4">
          <div className="alert alert-danger" role="alert">
            {error} <button type="button" className="btn btn-link p-0 align-baseline" onClick={() => window.location.reload()}>Try again</button>
          </div>
        </main>
      </>
    )
  }

  if (students === null) {
    return (
      <>
        {navbar}
        <main className="container-xl py-4"><p className="text-muted" role="status">Loading…</p></main>
      </>
    )
  }

  if (!child) {
    return (
      <>
        {navbar}
        <main className="container-xl py-4">
          <section className="panel">
            <h1 className="h4">No students are linked to your account yet</h1>
            <p className="mb-0">
              If you expect to see your child here, ask the school office to link your account and to record
              your consent.
            </p>
          </section>
        </main>
      </>
    )
  }

  if (!ready) {
    return (
      <>
        {navbar}
        <main className="container-xl py-4">
          <select
            className="form-select d-lg-none mb-3" aria-label="Choose child"
            value={childId} onChange={(e) => setChildId(Number(e.target.value))}
          >
            {kids.map((k) => <option key={k.id} value={k.id}>{k.name}, {k.grade}</option>)}
          </select>
          <p className="text-muted" role="status">Loading {child.first_name}’s records…</p>
        </main>
      </>
    )
  }

  const grades = buildGradeSummary(records.grades)
  const attendance = buildAttendanceSummary(records.attendance)
  const monthName = attendance
    ? new Date(attendance.year, attendance.month, 1).toLocaleDateString('en-PH', { month: 'long' })
    : ''
  const news = goodNews(grades, attendance, monthName)
  const shownQuarters = QUARTERS.filter((q) => q <= (grades.currentQuarter ?? 0))

  return (
    <>
      {navbar}

      <main className="container-xl py-4 d-grid gap-3">
        {/* Mobile child selector (the desktop one lives in the navbar) */}
        <select
          className="form-select d-lg-none" aria-label="Choose child"
          value={childId} onChange={(e) => setChildId(Number(e.target.value))}
        >
          {kids.map((k) => <option key={k.id} value={k.id}>{k.name}, {k.grade}</option>)}
        </select>

        <section>
          <h1 className="h3 mb-0">{fullName(child)}</h1>
          <p className="text-muted mb-0">
            {gradeLabel(child.grade_level)} · Section {child.section}
            {grades.currentQuarter ? ` · Quarter ${grades.currentQuarter}` : ''}
          </p>
        </section>

        <section className="row g-3" aria-label="Summary">
          <div className="col-6 col-lg-3"><div className="panel h-100">
            <div className="stat-label">General average</div>
            <div className="stat-value">{grades.average ?? '—'}</div>
            <div className="stat-label">
              {grades.change === null ? 'No earlier quarter to compare' : `Change from last quarter: ${signed(grades.change)}`}
            </div>
          </div></div>
          <div className="col-6 col-lg-3"><div className="panel h-100">
            <div className="stat-label"><span className="d-lg-none">Attendance</span><span className="d-none d-lg-inline">Attendance rate</span></div>
            <div className="stat-value">{attendance ? `${attendance.rate}%` : '—'}</div>
            <div className="stat-label d-none d-lg-block">Of recorded class periods</div>
          </div></div>
          <div className="col-6 col-lg-3"><div className="panel h-100">
            <div className="stat-label">Absences{attendance ? ` in ${monthName}` : ''}</div>
            <div className="stat-value">{attendance ? attendance.absences : '—'}</div>
            <div className="stat-label d-none d-lg-block">Days with an absence</div>
          </div></div>
          <div className="col-6 col-lg-3"><div className="panel h-100">
            <div className="stat-label">Late{attendance ? ` in ${monthName}` : ''}</div>
            <div className="stat-value">{attendance ? attendance.lates : '—'}</div>
            <div className="stat-label d-none d-lg-block">Days with a late mark</div>
          </div></div>
        </section>

        <div className="row g-3">
          <div className="col-lg-8 d-grid gap-3 align-content-start">
            <section className="panel" id="grades">
              <h2>Grades by subject</h2>

              {grades.subjects.length === 0 ? (
                <p className="mb-0">No grades have been recorded yet.</p>
              ) : (
                <>
                  {/* Desktop table */}
                  <table className="table grades-table align-middle mb-0 d-none d-md-table">
                    <thead>
                      <tr>
                        <th scope="col">Subject</th>
                        {shownQuarters.map((q) => <th key={q} scope="col">Q{q}</th>)}
                        <th scope="col">Trend</th><th scope="col">Needed to pass</th>
                      </tr>
                    </thead>
                    <tbody>
                      {grades.subjects.map((s) => (
                        <tr key={s.name}>
                          <th scope="row" className="fw-normal text-body">{s.name}</th>
                          {shownQuarters.map((q) => (
                            <td key={q} className={q === grades.currentQuarter ? 'fw-bold' : undefined}>{s.quarters[q] ?? '—'}</td>
                          ))}
                          <td><Trend direction={s.trend} /></td><td>{neededLabel(s.needed)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {/* Mobile compact list */}
                  <table className="table grades-table align-middle mb-0 d-md-none">
                    <thead>
                      <tr><th scope="col">Subject</th><th scope="col" className="text-end">Latest · Needed to pass</th></tr>
                    </thead>
                    <tbody>
                      {grades.subjects.map((s) => (
                        <tr key={s.name}>
                          <th scope="row" className="fw-normal text-body">{s.name}</th>
                          <td className="text-end">{s.latest} · {neededLabel(s.needed)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="small text-muted mt-2 mb-0">
                    A quarter grade is the average of that subject’s scores. “Needed to pass” is the average
                    still needed in the remaining quarters to reach 75 for the year.
                  </p>
                </>
              )}
            </section>

            {grades.subjects.length > 0 && (
              <section className="panel">
                <h2>Grade trend</h2>
                <TrendChart subjects={grades.subjects} />
              </section>
            )}
          </div>

          <div className="col-lg-4 d-grid gap-3 align-content-start">
            <section className="panel" id="attendance">
              <h2>Attendance{attendance ? ` in ${monthName}` : ''}</h2>
              {attendance ? <AttendanceCalendar attendance={attendance} /> : <p className="mb-0">No attendance has been recorded yet.</p>}
            </section>

            {news && (
              <section className="panel">
                <h2>Good news</h2>
                <p className="mb-0">{news}</p>
              </section>
            )}
          </div>
        </div>
      </main>
    </>
  )
}
