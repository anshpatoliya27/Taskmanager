export const STORAGE_KEY = 'meetflow_app_state_v1'

export const DEFAULT_ROLES = [
  { id: 'role-dev', name: 'Developer' },
  { id: 'role-design', name: 'Designer' },
  { id: 'role-pm', name: 'Product Manager' },
  { id: 'role-qa', name: 'QA Engineer' },
  { id: 'role-mkt', name: 'Marketing Manager' },
]

export const VALID_STATUSES = ['To Do', 'In Progress', 'Completed']

export function generateId(prefix = 'id') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

function getSafeStorage(customStorage) {
  if (customStorage) return customStorage
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage
  }
  return null
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

export function getInitialState() {
  return {
    roles: [...DEFAULT_ROLES],
    teamMembers: [],
    meetings: [],
    tasks: [],
  }
}

export function sanitizeState(raw) {
  const fallback = getInitialState()
  if (!isPlainObject(raw)) return fallback

  const roles = Array.isArray(raw.roles)
    ? raw.roles
        .filter((r) => isPlainObject(r) && typeof r.name === 'string' && r.name.trim())
        .map((r) => ({
          id: typeof r.id === 'string' && r.id.trim() ? r.id.trim() : generateId('role'),
          name: r.name.trim(),
        }))
    : fallback.roles

  const finalRoles = roles.length > 0 ? roles : fallback.roles

  const teamMembers = Array.isArray(raw.teamMembers)
    ? raw.teamMembers
        .filter((m) => isPlainObject(m) && typeof m.name === 'string' && m.name.trim())
        .map((m) => ({
          id: typeof m.id === 'string' && m.id.trim() ? m.id.trim() : generateId('mem'),
          name: m.name.trim(),
          email: typeof m.email === 'string' ? m.email.trim() : '',
          role: typeof m.role === 'string' ? m.role.trim() : '',
        }))
    : []

  const memberIds = new Set(teamMembers.map((m) => m.id))

  const meetings = Array.isArray(raw.meetings)
    ? raw.meetings
        .filter((mtg) => isPlainObject(mtg) && typeof mtg.title === 'string' && mtg.title.trim())
        .map((mtg) => ({
          id: typeof mtg.id === 'string' && mtg.id.trim() ? mtg.id.trim() : generateId('mtg'),
          title: mtg.title.trim(),
          meetingDate: typeof mtg.meetingDate === 'string' ? mtg.meetingDate : '',
          notes: typeof mtg.notes === 'string' ? mtg.notes : '',
          createdAt:
            typeof mtg.createdAt === 'string' ? mtg.createdAt : new Date().toISOString(),
        }))
    : []

  const meetingIds = new Set(meetings.map((m) => m.id))

  const tasks = Array.isArray(raw.tasks)
    ? raw.tasks
        .filter((t) => isPlainObject(t) && typeof t.title === 'string' && t.title.trim())
        .map((t) => ({
          id: typeof t.id === 'string' && t.id.trim() ? t.id.trim() : generateId('task'),
          meetingId:
            typeof t.meetingId === 'string' && meetingIds.has(t.meetingId)
              ? t.meetingId
              : null,
          title: t.title.trim(),
          description: typeof t.description === 'string' ? t.description : '',
          ownerId:
            typeof t.ownerId === 'string' && memberIds.has(t.ownerId) ? t.ownerId : null,
          deadline: typeof t.deadline === 'string' && t.deadline.trim() ? t.deadline.trim() : null,
          status: VALID_STATUSES.includes(t.status) ? t.status : 'To Do',
          createdAt:
            typeof t.createdAt === 'string' ? t.createdAt : new Date().toISOString(),
          updatedAt:
            typeof t.updatedAt === 'string' ? t.updatedAt : new Date().toISOString(),
        }))
    : []

  return {
    roles: finalRoles,
    teamMembers,
    meetings,
    tasks,
  }
}

export const storageService = {
  loadState(customStorage) {
    const store = getSafeStorage(customStorage)
    if (!store) return getInitialState()
    try {
      const raw = store.getItem(STORAGE_KEY)
      if (!raw) return getInitialState()
      const parsed = JSON.parse(raw)
      return sanitizeState(parsed)
    } catch {
      return getInitialState()
    }
  },

  saveState(state, customStorage) {
    const store = getSafeStorage(customStorage)
    const sanitized = sanitizeState(state)
    if (!store) return sanitized
    try {
      store.setItem(STORAGE_KEY, JSON.stringify(sanitized))
    } catch {
      // Ignore quota / private browsing errors gracefully
    }
    return sanitized
  },

  clearState(customStorage) {
    const store = getSafeStorage(customStorage)
    if (store) {
      try {
        store.removeItem(STORAGE_KEY)
      } catch {
        // Ignore storage error
      }
    }
    return getInitialState()
  },

  buildTaskSignature(meetingId, title) {
    const normalizedTitle = (title || '').trim().toLowerCase().replace(/\s+/g, ' ')
    return `${meetingId || 'manual'}::${normalizedTitle}`
  },

  deduplicateTasks(existingTasks, candidateTasks) {
    const seen = new Set(
      existingTasks.map((t) => storageService.buildTaskSignature(t.meetingId, t.title))
    )
    const added = []
    let skippedCount = 0

    for (const candidate of candidateTasks) {
      const sig = storageService.buildTaskSignature(candidate.meetingId, candidate.title)
      if (seen.has(sig)) {
        skippedCount += 1
        continue
      }
      seen.add(sig)
      added.push(candidate)
    }

    return { added, skippedCount }
  },
}
