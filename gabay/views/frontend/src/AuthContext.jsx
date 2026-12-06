import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import * as auth from './auth.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true) // true until the server has said who (if anyone) is logged in

  useEffect(() => {
    let live = true
    auth
      .fetchCurrentUser()
      .then((u) => live && setUser(u))
      .catch(() => live && setUser(null))
      .finally(() => live && setLoading(false))
    return () => {
      live = false
    }
  }, [])

  const signIn = useCallback(async (username, password, remember) => {
    const next = await auth.login(username, password, remember)
    setUser(next)
    return next
  }, [])

  const signOut = useCallback(async () => {
    try {
      await auth.logout()
    } catch {
      // even if the request fails, leave the screen: the server session ends on its own
    }
    setUser(null)
  }, [])

  // Called when the API says the session is gone (expired, or logged out elsewhere).
  const expire = useCallback(() => setUser(null), [])

  const value = useMemo(() => ({ user, loading, signIn, signOut, expire }), [user, loading, signIn, signOut, expire])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
