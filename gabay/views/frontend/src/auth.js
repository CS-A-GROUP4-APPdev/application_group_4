// Login against the Django API (session cookie). No password or user data is kept in the browser:
// who is logged in always comes from the server (GET /api/auth/me/).
import { get, post } from './api.js'

// Where each role lands after login. Other roles are added when their screens are built.
export const HOME_BY_ROLE = {
  parent: '/dashboard',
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
    throw new Error('This app is for parents for now. Staff screens are coming soon.')
  }
  return user
}

export const logout = () => post('/api/auth/logout/')
