import { Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './AuthContext.jsx'
import Login from './pages/Login.jsx'
import ParentDashboard from './pages/ParentDashboard.jsx'

// Anyone who is not logged in is sent back to the login page. The server decides who is logged in.
function RequireLogin({ children }) {
  const { user, loading } = useAuth()
  if (loading) return <p className="p-4 text-muted" role="status">Loading…</p>
  return user ? children : <Navigate to="/login" replace />
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<Login />} />
        <Route path="/dashboard" element={<RequireLogin><ParentDashboard /></RequireLogin>} />
        {/* Any unknown address goes back to the login page for now */}
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </AuthProvider>
  )
}
