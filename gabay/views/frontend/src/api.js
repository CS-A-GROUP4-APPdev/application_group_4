// Talks to the Django API. In development Vite forwards /api to Django (see vite.config.js),
// so the browser sees one address and the session cookie works without any CORS setup.

export class ApiError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status // 0 means the server could not be reached
  }
}

function cookie(name) {
  const found = document.cookie.split('; ').find((c) => c.startsWith(`${name}=`))
  return found ? decodeURIComponent(found.slice(name.length + 1)) : ''
}

async function request(method, path, body) {
  const headers = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (method !== 'GET') headers['X-CSRFToken'] = cookie('csrftoken') // Django rejects POSTs without it

  let res
  try {
    res = await fetch(path, {
      method,
      headers,
      credentials: 'same-origin',
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.')
  }

  let data = null
  try {
    data = await res.json()
  } catch {
    // empty or non-JSON body: fine, handled below
  }
  if (!res.ok) throw new ApiError(res.status, data?.detail || `Something went wrong (error ${res.status}).`)
  return data
}

export const get = (path) => request('GET', path)
export const post = (path, body = {}) => request('POST', path, body)
export const put = (path, body = {}) => request('PUT', path, body)

// 401 (not logged in) and 403 (API without a session) both mean: log in again.
export const isSessionError = (err) => err instanceof ApiError && (err.status === 401 || err.status === 403)
