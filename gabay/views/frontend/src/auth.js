// Login against the Django API (session cookie). No password or user data is kept in the browser:
// who is logged in always comes from the server (GET /api/auth/me/).
import { get, post } from './api.js'

// Where each role lands after login. Roles that have no screen yet (principal, student) are refused below.
export const HOME_BY_ROLE = {
  parent: '/dashboard',
  teacher: '/attendance',
  adviser: '/attendance',
  admin: '/attendance',
}

// Which roles may open each screen (the server checks again on every request).
export const ROLES_FOR = {
  dashboard: ['parent'],
  attendance: ['teacher', 'adviser', 'admin'],
}

export async function fetchCurrentUser() {
  try {
    return await get('/api/auth/me/')
  } catch (err) {
    if (err.status === 401) return null
    throw err
  }
}

export async function login(username, password, remember) {
  await get('/api/auth/csrf/') // makes Django set the CSRF cookie that the POST below sends back
  const user = await post('/api/auth/login/', { username, password, remember })
  if (!HOME_BY_ROLE[user.role]) {
    await post('/api/auth/logout/').catch(() => {}) // do not leave a session open for a screen that does not exist yet
    throw new Error('This account has no screen in the app yet. The app is open to parents, teachers and advisers for now.')
  }
  return user
}

export const logout = () => post('/api/auth/logout/')
