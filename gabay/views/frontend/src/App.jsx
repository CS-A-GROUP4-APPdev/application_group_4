import { Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './AuthContext.jsx'
import { HOME_BY_ROLE, ROLES_FOR } from './auth.js'
import AttendanceEncoding from './pages/AttendanceEncoding.jsx'
import Login from './pages/Login.jsx'
import ParentDashboard from './pages/ParentDashboard.jsx'

// Anyone who is not logged in is sent back to the login page, and anyone logged in with the wrong role
// goes to their own home screen. The server decides who is logged in and checks the role again on every request.
function RequireRole({ roles, children }) {
  const { user, loading } = useAuth()
  if (loading) return <p className="p-4 text-muted" role="status">Loading…</p>
  if (!user) return <Navigate to="/login" replace />
  if (!roles.includes(user.role)) return <Navigate to={HOME_BY_ROLE[user.role] ?? '/login'} replace />
  return children
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<Login />} />
        <Route path="/dashboard" element={<RequireRole roles={ROLES_FOR.dashboard}><ParentDashboard /></RequireRole>} />
        <Route path="/attendance" element={<RequireRole roles={ROLES_FOR.attendance}><AttendanceEncoding /></RequireRole>} />
        {/* Any unknown address goes back to the login page for now */}
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </AuthProvider>
  )
}
