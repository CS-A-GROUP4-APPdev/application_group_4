import { useState } from 'react'

const LINKS = [['Attendance', '/attendance']]
const ROLE_LABEL = { teacher: 'Teacher', adviser: 'Adviser', admin: 'Admin' }

// Top bar for the staff screens. More links are added here as the grade and notice screens are built.
export default function StaffNavbar({ user, onLogout }) {
  const [open, setOpen] = useState(false)

  return (
    <header className="gabay-nav">
      <div className="container-xl d-flex align-items-center gap-3 py-2">
        <button
          type="button"
          className="btn btn-link d-lg-none p-0 nav-toggle"
          aria-label="Menu"
          aria-expanded={open}
          aria-controls="staff-menu"
          onClick={() => setOpen(!open)}
        >
          ☰
        </button>
        <span className="logo-box d-none d-lg-flex">LOGO</span>
        <span className="brand">Gabay</span>

        <nav id="staff-menu" className={`nav-links ${open ? 'open' : ''}`} aria-label="Main">
          {LINKS.map(([label, href]) => (
            <a key={label} href={href} aria-current={href === '/attendance' ? 'page' : undefined}>
              {label}
            </a>
          ))}
        </nav>

        <div className="ms-auto d-flex align-items-center gap-3">
          <span className="d-none d-lg-inline small text-nowrap">
            {ROLE_LABEL[user?.role] ?? 'Staff'}: {user?.name}
          </span>
          <button type="button" className="btn btn-outline-dark btn-sm text-nowrap" onClick={onLogout}>Log out</button>
        </div>
      </div>
    </header>
  )
}
