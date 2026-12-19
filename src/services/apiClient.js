const SESSION_KEY = 'meetflow_auth_session_v1'

export function getConfiguredApiBase() {
  const envUrl =
    import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL
  if (envUrl && typeof envUrl === 'string' && envUrl.trim()) {
    const trimmed = envUrl.trim().replace(/\/+$/, '')
    return trimmed.endsWith('/api') ? trimmed : `${trimmed}/api`
  }
  if (
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1')
  ) {
    return 'http://127.0.0.1:8000/api'
  }
  return ''
}

export function loadSavedSession() {
  if (typeof window === 'undefined' || !window.localStorage) return null
  try {
    const raw = window.localStorage.getItem(SESSION_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function saveSession(session) {
  if (typeof window === 'undefined' || !window.localStorage) return
  try {
    if (!session) {
      window.localStorage.removeItem(SESSION_KEY)
    } else {
      window.localStorage.setItem(SESSION_KEY, JSON.stringify(session))
    }
  } catch {
    // ignore storage errors
  }
}

async function request(baseUrl, path, { method = 'GET', body, token } = {}) {
  const headers = { 'Content-Type': 'application/json' }
  if (token) {
    headers.Authorization = `Token ${token}`
  }

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })

  if (res.status === 204) return null

  let data = null
  try {
    data = await res.json()
  } catch {
    data = null
  }

  if (!res.ok) {
    const err = new Error(data?.detail || `Request failed (${res.status})`)
    err.status = res.status
    err.code = data?.code
    err.data = data
    throw err
  }
  return data
}

export const apiClient = {
  async checkHealth(baseUrl) {
    if (!baseUrl) return null
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 1500)
    try {
      const res = await fetch(`${baseUrl}/health/`, { signal: controller.signal })
      if (!res.ok) return null
      return await res.json()
    } catch {
      return null
    } finally {
      clearTimeout(timer)
    }
  },

  login: (baseUrl, payload) =>
    request(baseUrl, '/auth/login/', { method: 'POST', body: payload }),

  register: (baseUrl, payload) =>
    request(baseUrl, '/auth/register/', { method: 'POST', body: payload }),

  demoLogin: (baseUrl, role = 'ADMIN') =>
    request(baseUrl, '/auth/demo-login/', { method: 'POST', body: { role } }),

  logout: (baseUrl, token) =>
    request(baseUrl, '/auth/logout/', { method: 'POST', token }),

  me: (baseUrl, token) => request(baseUrl, '/auth/me/', { token }),

  listRoles: (baseUrl, token) => request(baseUrl, '/roles/', { token }),
  createRole: (baseUrl, token, name) =>
    request(baseUrl, '/roles/', { method: 'POST', body: { name }, token }),
  deleteRole: (baseUrl, token, id) =>
    request(baseUrl, `/roles/${id}/`, { method: 'DELETE', token }),

  listMembers: (baseUrl, token) => request(baseUrl, '/members/', { token }),
  createMember: (baseUrl, token, payload) =>
    request(baseUrl, '/members/', { method: 'POST', body: payload, token }),
  updateMember: (baseUrl, token, id, payload) =>
    request(baseUrl, `/members/${id}/`, { method: 'PATCH', body: payload, token }),
  deleteMember: (baseUrl, token, id) =>
    request(baseUrl, `/members/${id}/`, { method: 'DELETE', token }),

  listMeetings: (baseUrl, token) => request(baseUrl, '/meetings/', { token }),
  createMeeting: (baseUrl, token, payload) =>
    request(baseUrl, '/meetings/', { method: 'POST', body: payload, token }),
  deleteMeeting: (baseUrl, token, id) =>
    request(baseUrl, `/meetings/${id}/`, { method: 'DELETE', token }),

  extractStructured: (baseUrl, token, payload) =>
    request(baseUrl, '/meetings/extract-structured/', {
      method: 'POST',
      body: payload,
      token,
    }),

  extractWithAi: (baseUrl, token, payload) =>
    request(baseUrl, '/meetings/extract-ai/', {
      method: 'POST',
      body: payload,
      token,
    }),

  confirmTasks: (baseUrl, token, payload) =>
    request(baseUrl, '/meetings/confirm-tasks/', {
      method: 'POST',
      body: payload,
      token,
    }),

  listTasks: (baseUrl, token) => request(baseUrl, '/tasks/', { token }),
  createTask: (baseUrl, token, payload) =>
    request(baseUrl, '/tasks/', { method: 'POST', body: payload, token }),
  updateTask: (baseUrl, token, id, payload) =>
    request(baseUrl, `/tasks/${id}/`, { method: 'PATCH', body: payload, token }),
  updateTaskStatus: (baseUrl, token, id, status) =>
    request(baseUrl, `/tasks/${id}/status/`, {
      method: 'PATCH',
      body: { status },
      token,
    }),
  deleteTask: (baseUrl, token, id) =>
    request(baseUrl, `/tasks/${id}/`, { method: 'DELETE', token }),
  getDashboardStats: (baseUrl, token) =>
    request(baseUrl, '/dashboard/stats/', { token }),
}
