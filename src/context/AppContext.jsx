import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { createSampleData } from '../data/sampleData'
import { generateId, storageService } from '../services/storageService'

const AppContext = createContext(null)

export function AppProvider({ children }) {
  const [state, setState] = useState(() => storageService.loadState())
  const [toasts, setToasts] = useState([])

  useEffect(() => {
    storageService.saveState(state)
  }, [state])

  const notify = useCallback((message, type = 'success') => {
    const id = generateId('toast')
    setToasts((prev) => [...prev, { id, message, type }])
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 3500)
  }, [])

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  // Role operations
  const addRole = useCallback(
    (name) => {
      const trimmed = name.trim()
      if (!trimmed) return { ok: false, error: 'Role name is required.' }
      const exists = state.roles.some(
        (r) => r.name.toLowerCase() === trimmed.toLowerCase()
      )
      if (exists) {
        return { ok: false, error: `Role "${trimmed}" already exists.` }
      }
      const newRole = { id: generateId('role'), name: trimmed }
      setState((prev) => ({
        ...prev,
        roles: [...prev.roles, newRole],
      }))
      notify(`Role "${trimmed}" created`)
      return { ok: true, role: newRole }
    },
    [state.roles, notify]
  )

  const deleteRole = useCallback(
    (roleId) => {
      const target = state.roles.find((r) => r.id === roleId)
      if (!target) return
      setState((prev) => ({
        ...prev,
        roles: prev.roles.filter((r) => r.id !== roleId),
        teamMembers: prev.teamMembers.map((m) =>
          m.role.toLowerCase() === target.name.toLowerCase() ? { ...m, role: '' } : m
        ),
      }))
      notify(`Role "${target.name}" removed`, 'info')
    },
    [state.roles, notify]
  )

  // Team member operations
  const addTeamMember = useCallback(
    ({ name, email = '', role = '' }) => {
      const trimmedName = name.trim()
      const trimmedRole = role.trim()
      if (!trimmedName) return { ok: false, error: 'Member name is required.' }

      let createdMember = null
      setState((prev) => {
        const matchedRole = trimmedRole
          ? prev.roles.find(
              (r) => r.name.toLowerCase() === trimmedRole.toLowerCase()
            )
          : null
        const canonicalRole = matchedRole ? matchedRole.name : trimmedRole
        const nextRoles =
          trimmedRole && !matchedRole
            ? [...prev.roles, { id: generateId('role'), name: trimmedRole }]
            : prev.roles

        createdMember = {
          id: generateId('mem'),
          name: trimmedName,
          email: email.trim(),
          role: canonicalRole,
        }

        return {
          ...prev,
          roles: nextRoles,
          teamMembers: [...prev.teamMembers, createdMember],
        }
      })
      notify(`Added team member "${trimmedName}"`)
      return { ok: true, member: createdMember }
    },
    [notify]
  )

  const updateTeamMember = useCallback(
    (id, updates) => {
      const trimmedName = (updates.name || '').trim()
      const trimmedRole = (updates.role || '').trim()
      if (!trimmedName) return { ok: false, error: 'Member name is required.' }

      setState((prev) => {
        const matchedRole = trimmedRole
          ? prev.roles.find(
              (r) => r.name.toLowerCase() === trimmedRole.toLowerCase()
            )
          : null
        const canonicalRole = matchedRole ? matchedRole.name : trimmedRole
        const nextRoles =
          trimmedRole && !matchedRole
            ? [...prev.roles, { id: generateId('role'), name: trimmedRole }]
            : prev.roles

        return {
          ...prev,
          roles: nextRoles,
          teamMembers: prev.teamMembers.map((m) =>
            m.id === id
              ? {
                  ...m,
                  name: trimmedName,
                  email: (updates.email || '').trim(),
                  role: canonicalRole,
                }
              : m
          ),
        }
      })
      notify(`Updated team member "${trimmedName}"`)
      return { ok: true }
    },
    [notify]
  )

  const removeTeamMember = useCallback(
    (id) => {
      const target = state.teamMembers.find((m) => m.id === id)
      setState((prev) => ({
        ...prev,
        teamMembers: prev.teamMembers.filter((m) => m.id !== id),
        tasks: prev.tasks.map((t) =>
          t.ownerId === id
            ? { ...t, ownerId: null, updatedAt: new Date().toISOString() }
            : t
        ),
      }))
      if (target) {
        notify(`Removed "${target.name}" (tasks marked Unassigned)`, 'info')
      }
    },
    [state.teamMembers, notify]
  )

  // Meeting + task confirmation operations
  const saveMeetingAndTasks = useCallback(
    ({ existingMeetingId = null, title, meetingDate, notes, draftTasks = [] }) => {
      const cleanTitle = (title || '').trim()
      if (!cleanTitle) {
        return { ok: false, error: 'Meeting title is required.' }
      }

      const now = new Date().toISOString()
      const matchedExistingMeeting = !existingMeetingId
        ? state.meetings.find(
            (m) =>
              m.title.trim().toLowerCase() === cleanTitle.toLowerCase() &&
              m.meetingDate === meetingDate &&
              m.notes.trim() === (notes || '').trim()
          )
        : null
      const meetingId =
        existingMeetingId || matchedExistingMeeting?.id || generateId('mtg')

      const candidateTasks = draftTasks
        .filter((d) => d.title && d.title.trim())
        .map((d) => ({
          id: generateId('task'),
          meetingId,
          title: d.title.trim(),
          description: (d.description || '').trim(),
          ownerId: d.ownerId || null,
          deadline: d.deadline || null,
          status: d.status || 'To Do',
          createdAt: now,
          updatedAt: now,
        }))

      const { added, skippedCount } = storageService.deduplicateTasks(
        state.tasks,
        candidateTasks
      )

      setState((prev) => {
        const existingMeeting = prev.meetings.find((m) => m.id === meetingId)
        const nextMeetings = existingMeeting
          ? prev.meetings.map((m) =>
              m.id === meetingId
                ? { ...m, title: cleanTitle, meetingDate, notes }
                : m
            )
          : [
              {
                id: meetingId,
                title: cleanTitle,
                meetingDate,
                notes,
                createdAt: now,
              },
              ...prev.meetings,
            ]

        const { added: freshAdded } = storageService.deduplicateTasks(
          prev.tasks,
          candidateTasks
        )

        return {
          ...prev,
          meetings: nextMeetings,
          tasks: [...freshAdded, ...prev.tasks],
        }
      })

      const addedCount = added.length
      if (addedCount > 0 && skippedCount > 0) {
        notify(
          `Saved ${addedCount} task(s); skipped ${skippedCount} duplicate(s).`
        )
      } else if (addedCount > 0) {
        notify(`Saved meeting and ${addedCount} action item(s).`)
      } else if (skippedCount > 0) {
        notify('All extracted tasks were already saved (duplicates prevented).', 'info')
      } else {
        notify('Meeting notes saved.')
      }

      return { ok: true, addedCount, skippedCount, meetingId }
    },
    [state.tasks, state.meetings, notify]
  )

  const deleteMeeting = useCallback(
    (meetingId, deleteLinkedTasks = false) => {
      const target = state.meetings.find((m) => m.id === meetingId)
      setState((prev) => ({
        ...prev,
        meetings: prev.meetings.filter((m) => m.id !== meetingId),
        tasks: deleteLinkedTasks
          ? prev.tasks.filter((t) => t.meetingId !== meetingId)
          : prev.tasks.map((t) =>
              t.meetingId === meetingId ? { ...t, meetingId: null } : t
            ),
      }))
      if (target) {
        notify(`Deleted meeting "${target.title}"`, 'info')
      }
    },
    [state.meetings, notify]
  )

  // Task operations
  const addTask = useCallback(
    ({ title, description = '', ownerId = null, meetingId = null, deadline = null, status = 'To Do' }) => {
      const cleanTitle = (title || '').trim()
      if (!cleanTitle) return { ok: false, error: 'Task title is required.' }
      const now = new Date().toISOString()
      const newTask = {
        id: generateId('task'),
        meetingId: meetingId || null,
        title: cleanTitle,
        description: description.trim(),
        ownerId: ownerId || null,
        deadline: deadline || null,
        status,
        createdAt: now,
        updatedAt: now,
      }
      setState((prev) => ({
        ...prev,
        tasks: [newTask, ...prev.tasks],
      }))
      notify('Action item created')
      return { ok: true, task: newTask }
    },
    [notify]
  )

  const updateTask = useCallback(
    (taskId, updates) => {
      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === taskId
            ? {
                ...t,
                ...updates,
                title: updates.title !== undefined ? updates.title.trim() : t.title,
                updatedAt: new Date().toISOString(),
              }
            : t
        ),
      }))
      if (updates.status && Object.keys(updates).length === 1) {
        notify(`Status updated to "${updates.status}"`)
      } else {
        notify('Action item updated')
      }
    },
    [notify]
  )

  const deleteTask = useCallback(
    (taskId) => {
      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== taskId),
      }))
      notify('Action item deleted', 'info')
    },
    [notify]
  )

  // Demo workspace loader
  const loadDemoWorkspace = useCallback(() => {
    const sample = createSampleData()
    setState(sample)
    notify('Sample team, meeting, and tasks loaded')
  }, [notify])

  const clearAllData = useCallback(() => {
    const cleared = storageService.clearState()
    setState(cleared)
    notify('Workspace reset to empty state', 'info')
  }, [notify])

  const value = useMemo(
    () => ({
      ...state,
      toasts,
      dismissToast,
      notify,
      addRole,
      deleteRole,
      addTeamMember,
      updateTeamMember,
      removeTeamMember,
      saveMeetingAndTasks,
      deleteMeeting,
      addTask,
      updateTask,
      deleteTask,
      loadDemoWorkspace,
      clearAllData,
    }),
    [
      state,
      toasts,
      dismissToast,
      notify,
      addRole,
      deleteRole,
      addTeamMember,
      updateTeamMember,
      removeTeamMember,
      saveMeetingAndTasks,
      deleteMeeting,
      addTask,
      updateTask,
      deleteTask,
      loadDemoWorkspace,
      clearAllData,
    ]
  )

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used inside AppProvider')
  return ctx
}
