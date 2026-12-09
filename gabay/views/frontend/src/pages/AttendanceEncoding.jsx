import { Fragment, useEffect, useState } from 'react'
import StaffNavbar from '../components/StaffNavbar.jsx'
import { get, isSessionError, put } from '../api.js'
import { useAuth } from '../AuthContext.jsx'
import { gradeLabel } from '../childData.js'
import {
  STATUSES, countMarks, isDirty, markTheRest, marksFrom, plural, prettyDate, toRecords, todayISO,
} from '../attendanceSheet.js'

// Teachers record who was present, absent, late or excused for one class, subject, date and period.
// Saving a period that was already recorded updates it: the database keeps one record per
// student, subject, date and period.
export default function AttendanceEncoding() {
  const { user, signOut, expire } = useAuth()
  const [options, setOptions] = useState(null) // { classes, subjects, max_period }
  const [classIndex, setClassIndex] = useState('')
  const [subjectId, setSubjectId] = useState('')
  const [date, setDate] = useState(() => todayISO())
  const [period, setPeriod] = useState('1')
  const [sheet, setSheet] = useState(null) // the period as the server has it
  const [marks, setMarks] = useState({}) // what is on screen: { studentId: status }
  const [busy, setBusy] = useState('') // '' | 'loading' | 'saving'
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const klass = options && classIndex !== '' ? options.classes[Number(classIndex)] : null
  const subject = options?.subjects.find((s) => String(s.id) === subjectId)
  const dirty = sheet ? isDirty(sheet.students, marks) : false

  // 1. The classes and subjects this teacher can choose from.
  useEffect(() => {
    let live = true
    get('/api/attendance/options/')
      .then((data) => {
        if (!live) return
        setOptions(data)
        if (data.classes.length === 1) setClassIndex('0')
        if (data.subjects.length === 1) setSubjectId(String(data.subjects[0].id))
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

  // 2. The class list for the chosen class, subject, date and period, with anything already recorded.
  useEffect(() => {
    if (!klass || !subjectId || !date || !period) {
      setSheet(null)
      setMarks({})
      return
    }
    let live = true
    setBusy('loading')
    setError('')
    setNotice('')
    const query = new URLSearchParams({
      grade_level: klass.grade_level, section: klass.section, subject: subjectId, date, period,
    })
    get(`/api/attendance/sheet/?${query}`)
      .then((data) => {
        if (!live) return
        setSheet(data)
        setMarks(marksFrom(data.students))
        setBusy('')
      })
      .catch((err) => {
        if (!live) return
        if (isSessionError(err)) return expire()
        setSheet(null)
        setMarks({})
        setError(err.message)
        setBusy('')
      })
    return () => {
      live = false
    }
  }, [klass, subjectId, date, period, expire])

  // Warn before the page is closed with marks that were not saved.
  useEffect(() => {
    if (!dirty) return undefined
    const warn = (e) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  // Changing class, subject, date or period loads a different list, so unsaved marks would be lost.
  const change = (setter) => (e) => {
    if (dirty && !window.confirm('You have unsaved changes. Discard them?')) return
    setter(e.target.value)
  }

  async function save() {
    setBusy('saving')
    setError('')
    setNotice('')
    try {
      const data = await put('/api/attendance/sheet/', {
        grade_level: klass.grade_level,
        section: klass.section,
        subject: Number(subjectId),
        date,
        period: Number(period),
        records: toRecords(sheet.students, marks),
      })
      setSheet(data)
      setMarks(marksFrom(data.students))
      setNotice(`Saved ${plural(data.saved, 'student')} for ${subject.name}, period ${period}, ${prettyDate(date)}.`)
    } catch (err) {
      if (err.status === 401) expire()
      else setError(err.message)
    } finally {
      setBusy('')
    }
  }

  const counts = sheet ? countMarks(sheet.students, marks) : null

  return (
    <>
      <StaffNavbar user={user} onLogout={signOut} />

      <main className="container-xl py-4 d-grid gap-3">
        <section>
          <h1 className="h3 mb-0">Attendance</h1>
          <p className="text-muted mb-0">Record who was present in each class period.</p>
        </section>

        {error && <div className="alert alert-danger mb-0" role="alert">{error}</div>}

        {options === null ? (
          !error && <p className="text-muted" role="status">Loading…</p>
        ) : options.classes.length === 0 || options.subjects.length === 0 ? (
          <section className="panel">
            <h2>Nothing to record yet</h2>
            <p className="mb-0">
              {options.classes.length === 0
                ? 'No students have been added yet.'
                : 'No subjects have been added yet. Ask the school admin to add them.'}
            </p>
          </section>
        ) : (
          <section className="panel" aria-label="Choose the class period">
            <div className="row g-3">
              <div className="col-12 col-md-6 col-lg-3">
                <label className="form-label" htmlFor="att-class">Class</label>
                <select id="att-class" className="form-select" value={classIndex} onChange={change(setClassIndex)}>
                  <option value="">Choose a class</option>
                  {options.classes.map((c, i) => (
                    <option key={`${c.grade_level}-${c.section}`} value={i}>
                      {gradeLabel(c.grade_level)} · {c.section} ({plural(c.total, 'student')})
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-12 col-md-6 col-lg-3">
                <label className="form-label" htmlFor="att-subject">Subject</label>
                <select id="att-subject" className="form-select" value={subjectId} onChange={change(setSubjectId)}>
                  <option value="">Choose a subject</option>
                  {options.subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div className="col-7 col-md-6 col-lg-3">
                <label className="form-label" htmlFor="att-date">Date</label>
                <input
                  id="att-date" type="date" className="form-control" value={date} max={todayISO()}
                  onChange={change(setDate)}
                />
              </div>
              <div className="col-5 col-md-6 col-lg-3">
                <label className="form-label" htmlFor="att-period">Period</label>
                <select id="att-period" className="form-select" value={period} onChange={change(setPeriod)}>
                  {Array.from({ length: options.max_period }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>Period {n}</option>
                  ))}
                </select>
              </div>
            </div>
          </section>
        )}

        {busy === 'loading' && <p className="text-muted" role="status">Loading the class list…</p>}

        {sheet && busy !== 'loading' && (
          <section className="panel" aria-label="Class list">
            <h2>
              {gradeLabel(klass.grade_level)} · {klass.section}: {subject.name}, period {period},{' '}
              {prettyDate(date)}
            </h2>

            {notice && <div className="alert alert-success" role="status">{notice}</div>}

            {sheet.recorded > 0 && (
              <p className="recorded-note">
                Already recorded for this period ({sheet.recorded} of {sheet.students.length}). Saving updates
                it. It does not add a second record.
              </p>
            )}

            {sheet.students.length === 0 ? (
              <p className="mb-0">There are no students in this class.</p>
            ) : (
              <>
                <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
                  <ul className="attn-chips" aria-label="Totals">
                    {STATUSES.map((st) => (
                      <li key={st.value} className={`attn-chip attn-chip-${st.value}`}>{st.label} {counts[st.value]}</li>
                    ))}
                    <li className="attn-chip">Not marked {counts.unmarked}</li>
                  </ul>
                  <button
                    type="button" className="btn btn-outline-primary btn-sm ms-md-auto"
                    disabled={counts.unmarked === 0 || busy === 'saving'}
                    onClick={() => setMarks(markTheRest(sheet.students, marks))}
                  >
                    Mark everyone else present
                  </button>
                </div>

                <ul className="attn-list">
                  {sheet.students.map((s) => (
                    <li key={s.id} className="attn-row">
                      <div>
                        <span className="attn-name">{s.name}</span>
                        <span className="attn-lrn">LRN {s.lrn}</span>
                      </div>
                      <div className="btn-group attn-group" role="radiogroup" aria-label={`Status for ${s.name}`}>
                        {STATUSES.map((st) => {
                          const id = `st-${s.id}-${st.value}`
                          return (
                            <Fragment key={st.value}>
                              <input
                                type="radio" className="btn-check" name={`st-${s.id}`} id={id} autoComplete="off"
                                checked={marks[s.id] === st.value}
                                onChange={() => setMarks((m) => ({ ...m, [s.id]: st.value }))}
                              />
                              <label className={`btn btn-outline-secondary attn-${st.value}`} htmlFor={id} aria-label={st.label}>
                                <span className="d-none d-sm-inline">{st.label}</span>
                                <span className="d-sm-none" aria-hidden="true">{st.short}</span>
                              </label>
                            </Fragment>
                          )
                        })}
                      </div>
                    </li>
                  ))}
                </ul>

                <div className="d-flex flex-wrap align-items-center gap-3 mt-3">
                  <button type="button" className="btn btn-primary" disabled={!dirty || busy === 'saving'} onClick={save}>
                    {busy === 'saving' ? 'Saving…' : 'Save attendance'}
                  </button>
                  {counts.unmarked > 0 && (
                    <span className="small text-muted">
                      {plural(counts.unmarked, 'student')} not marked yet will be left out.
                    </span>
                  )}
                  {dirty && <span className="small fw-bold">You have unsaved changes.</span>}
                </div>
              </>
            )}
          </section>
        )}
      </main>
    </>
  )
}
