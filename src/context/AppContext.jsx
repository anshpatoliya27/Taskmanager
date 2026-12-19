import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { createSampleData } from '../data/sampleData'
import { extractActionItems } from '../engine/extractionEngine'
import {
  apiClient,
  getConfiguredApiBase,
  loadSavedSession,
  saveSession,
} from '../services/apiClient'
import { generateId, storageService } from '../services/storageService'

const AppContext = createContext(null)

function mapMemberFromApi(m) {
  return {
    id: m.id,
    name: m.name,
    email: m.email || '',
    role: m.role || '',
    accessRole: m.access_role || 'MEMBER',
    hasLogin: Boolean(m.has_login),
  }
}

function mapMeetingFromApi(m) {
  return {
    id: m.id,
    title: m.title,
    meetingDate: m.meeting_date,
    notes: m.notes || '',
    createdAt: m.created_at,
  }
}

function mapTaskFromApi(t) {
  return {
    id: t.id,
    meetingId: t.meeting_id || null,
    title: t.title,
    description: t.description || '',
    ownerId: t.owner_id || null,
    deadline: t.deadline || null,
    status: t.status || 'To Do',
    extractionMethod: t.extraction_method || 'rule_based',
    sourceText: t.source_text || '',
    createdAt: t.created_at,
    updatedAt: t.updated_at,
  }
}

export function AppProvider({ children }) {
  const apiBase = useMemo(() => getConfiguredApiBase(), [])
  const [mode, setMode] = useState('offline') // 'api' | 'offline'
  const [backendInfo, setBackendInfo] = useState(null)
  const [apiBooting, setApiBooting] = useState(Boolean(apiBase))
  const [session, setSession] = useState(() => loadSavedSession())

  const [state, setState] = useState(() => storageService.loadState())
  const [toasts, setToasts] = useState([])

  const notify = useCallback((message, type = 'success') => {
    const id = generateId('toast')
    setToasts((prev) => [...prev, { id, message, type }])
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 4000)
  }, [])

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  // Persist local state only in offline mode
  useEffect(() => {
    if (mode === 'offline') {
      storageService.saveState(state)
    }
  }, [state, mode])

  const loadWorkspaceFromApi = useCallback(
    async (activeSession) => {
      if (!apiBase || !activeSession?.token) return
      const token = activeSession.token
      const [roles, members, meetings, tasks] = await Promise.all([
        apiClient.listRoles(apiBase, token),
        apiClient.listMembers(apiBase, token),
        apiClient.listMeetings(apiBase, token),
        apiClient.listTasks(apiBase, token),
      ])
      setState({
        roles: roles.map((r) => ({ id: r.id, name: r.name })),
        teamMembers: members.map(mapMemberFromApi),
        meetings: meetings.map(mapMeetingFromApi),
        tasks: tasks.map(mapTaskFromApi),
      })
    },
    [apiBase]
  )

  // Probe Django API on startup if VITE_API_BASE_URL or localhost:8000 is configured
  useEffect(() => {
    let cancelled = false
    async function boot() {
      if (!apiBase) {
        setApiBooting(false)
        setMode('offline')
        return
      }
      const health = await apiClient.checkHealth(apiBase)
      if (cancelled) return
      if (!health) {
        setMode('offline')
        setApiBooting(false)
        return
      }
      setBackendInfo(health)
      setMode('api')
      if (session?.token) {
        try {
          const me = await apiClient.me(apiBase, session.token)
          if (cancelled) return
          const nextSession = { ...me }
          setSession(nextSession)
          saveSession(nextSession)
          await loadWorkspaceFromApi(nextSession)
        } catch {
          if (cancelled) return
          setSession(null)
          saveSession(null)
        }
      }
      setApiBooting(false)
    }
    boot()
    return () => {
      cancelled = true
    }
  }, [apiBase]) // eslint-disable-line react-hooks/exhaustive-deps

  // Auth actions (API mode)
  const login = useCallback(
    async (credentials) => {
      const data = await apiClient.login(apiBase, credentials)
      setSession(data)
      saveSession(data)
      await loadWorkspaceFromApi(data)
      notify(`Signed in to ${data.workspace.name}`)
      return data
    },
    [apiBase, loadWorkspaceFromApi, notify]
  )

  const register = useCallback(
    async (payload) => {
      const data = await apiClient.register(apiBase, payload)
      setSession(data)
      saveSession(data)
      await loadWorkspaceFromApi(data)
      notify(`Created workspace "${data.workspace.name}"`)
      return data
    },
    [apiBase, loadWorkspaceFromApi, notify]
  )

  const demoLogin = useCallback(
    async (role = 'ADMIN') => {
      const data = await apiClient.demoLogin(apiBase, role)
      setSession(data)
      saveSession(data)
      await loadWorkspaceFromApi(data)
      notify(
        `Signed in as ${data.membership.name} (${data.membership.access_role})`
      )
      return data
    },
    [apiBase, loadWorkspaceFromApi, notify]
  )

  const logout = useCallback(async () => {
    if (mode === 'api' && session?.token) {
      try {
        await apiClient.logout(apiBase, session.token)
      } catch {
        // ignore network errors on logout
      }
    }
    setSession(null)
    saveSession(null)
    setState(storageService.loadState())
    notify('Signed out', 'info')
  }, [mode, apiBase, session, notify])

  const switchToOfflineMode = useCallback(() => {
    setMode('offline')
    setState(storageService.loadState())
    notify('Switched to Offline Local Mode', 'info')
  }, [notify])

  const connectToApiMode = useCallback(async () => {
    if (!apiBase) {
      notify('No backend API URL configured (VITE_API_BASE_URL).', 'error')
      return false
    }
    const health = await apiClient.checkHealth(apiBase)
    if (!health) {
      notify(`Could not reach Django API at ${apiBase}`, 'error')
      return false
    }
    setBackendInfo(health)
    setMode('api')
    if (session?.token) {
      await loadWorkspaceFromApi(session)
    }
    notify(`Connected to Django backend (${health.database})`)
    return true
  }, [apiBase, session, loadWorkspaceFromApi, notify])

  // Role operations
  const addRole = useCallback(
    async (name) => {
      const trimmed = name.trim()
      if (!trimmed) return { ok: false, error: 'Role name is required.' }
      if (mode === 'api') {
        try {
          const created = await apiClient.createRole(apiBase, session.token, trimmed)
          setState((prev) => ({
            ...prev,
            roles: [...prev.roles, { id: created.id, name: created.name }],
          }))
          notify(`Role "${created.name}" created`)
          return { ok: true, role: created }
        } catch (err) {
          return { ok: false, error: err.message }
        }
      }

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
    [mode, apiBase, session, state.roles, notify]
  )

  const deleteRole = useCallback(
    async (roleId) => {
      const target = state.roles.find((r) => r.id === roleId)
      if (mode === 'api') {
        try {
          await apiClient.deleteRole(apiBase, session.token, roleId)
          setState((prev) => ({
            ...prev,
            roles: prev.roles.filter((r) => r.id !== roleId),
            teamMembers: prev.teamMembers.map((m) =>
              target && m.role.toLowerCase() === target.name.toLowerCase()
                ? { ...m, role: '' }
                : m
            ),
          }))
          if (target) notify(`Role "${target.name}" removed`, 'info')
        } catch (err) {
          notify(err.message, 'error')
        }
        return
      }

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
    [mode, apiBase, session, state.roles, notify]
  )

  // Team member operations
  const addTeamMember = useCallback(
    async ({ name, email = '', role = '', accessRole = 'MEMBER', username = '', password = '' }) => {
      const trimmedName = name.trim()
      const trimmedRole = role.trim()
      if (!trimmedName) return { ok: false, error: 'Member name is required.' }

      if (mode === 'api') {
        try {
          const created = await apiClient.createMember(apiBase, session.token, {
            name: trimmedName,
            email: email.trim(),
            role_name: trimmedRole,
            access_role: accessRole,
            username: username.trim(),
            password,
          })
          await loadWorkspaceFromApi(session)
          notify(`Added team member "${created.name}"`)
          return { ok: true, member: mapMemberFromApi(created) }
        } catch (err) {
          return { ok: false, error: err.message }
        }
      }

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
          accessRole,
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
    [mode, apiBase, session, loadWorkspaceFromApi, notify]
  )

  const updateTeamMember = useCallback(
    async (id, updates) => {
      const trimmedName = (updates.name || '').trim()
      const trimmedRole = (updates.role || '').trim()
      if (!trimmedName) return { ok: false, error: 'Member name is required.' }

      if (mode === 'api') {
        try {
          await apiClient.updateMember(apiBase, session.token, id, {
            name: trimmedName,
            email: (updates.email || '').trim(),
            role_name: trimmedRole,
            ...(updates.accessRole ? { access_role: updates.accessRole } : {}),
          })
          await loadWorkspaceFromApi(session)
          notify(`Updated team member "${trimmedName}"`)
          return { ok: true }
        } catch (err) {
          return { ok: false, error: err.message }
        }
      }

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
                  accessRole: updates.accessRole || m.accessRole || 'MEMBER',
                }
              : m
          ),
        }
      })
      notify(`Updated team member "${trimmedName}"`)
      return { ok: true }
    },
    [mode, apiBase, session, loadWorkspaceFromApi, notify]
  )

  const removeTeamMember = useCallback(
    async (id) => {
      const target = state.teamMembers.find((m) => m.id === id)
      if (mode === 'api') {
        try {
          await apiClient.deleteMember(apiBase, session.token, id)
          setState((prev) => ({
            ...prev,
            teamMembers: prev.teamMembers.filter((m) => m.id !== id),
            tasks: prev.tasks.map((t) =>
              t.ownerId === id ? { ...t, ownerId: null } : t
            ),
          }))
          if (target) notify(`Removed "${target.name}" (tasks marked Unassigned)`, 'info')
        } catch (err) {
          notify(err.message, 'error')
        }
        return
      }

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
    [mode, apiBase, session, state.teamMembers, notify]
  )

  // Extraction methods (Hybrid: Structured Rule-Based + Optional AI)
  const extractStructuredNotes = useCallback(
    async ({ notes, meetingDate }) => {
      if (mode === 'api') {
        const res = await apiClient.extractStructured(apiBase, session.token, {
          notes,
          meeting_date: meetingDate,
        })
        return {
          items: res.items.map((item, idx) => ({
            tempId: `draft-${idx}-${Math.random().toString(36).slice(2, 6)}`,
            title: item.title,
            description: item.description || '',
            ownerId: item.owner_id || null,
            mentionedName: item.mentioned_name || null,
            mentionedRole: item.mentioned_role || null,
            ownerMatchReason: item.owner_match_reason || 'unassigned',
            ambiguousCandidates: item.ambiguous_candidates || [],
            deadline: item.deadline || null,
            deadlineText: item.deadline_text || null,
            status: item.status || 'To Do',
            extractionMethod: item.extraction_method || 'rule_based',
            sourceText: item.source_text || '',
          })),
          skippedCount: res.skipped_count || 0,
          extractionMethod: res.extraction_method || 'rule_based',
          suggestion: res.suggestion || null,
        }
      }

      return extractActionItems({
        notes,
        meetingDate,
        teamMembers: state.teamMembers,
        roles: state.roles,
      })
    },
    [mode, apiBase, session, state.teamMembers, state.roles]
  )

  const extractWithAiNotes = useCallback(
    async ({ notes, meetingDate }) => {
      if (mode !== 'api') {
        const err = new Error(
          'AI analysis requires the Django backend with an LLM API key configured (LLM_API_KEY, OPENAI_API_KEY, or GEMINI_API_KEY). Structured rule-based extraction works offline.'
        )
        err.code = 'llm_not_configured'
        throw err
      }
      const res = await apiClient.extractWithAi(apiBase, session.token, {
        notes,
        meeting_date: meetingDate,
      })
      return {
        items: res.items.map((item, idx) => ({
          tempId: `ai-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          title: item.title,
          description: item.description || '',
          ownerId: item.owner_id || null,
          mentionedName: item.mentioned_name || null,
          mentionedRole: item.mentioned_role || null,
          ownerMatchReason: item.owner_match_reason || 'unassigned',
          ambiguousCandidates: item.ambiguous_candidates || [],
          deadline: item.deadline || null,
          deadlineText: item.deadline_text || null,
          status: item.status || 'To Do',
          extractionMethod: 'llm',
          sourceText: item.source_text || '',
        })),
        skippedCount: 0,
        extractionMethod: 'llm',
        suggestion: null,
      }
    },
    [mode, apiBase, session]
  )

  // Meeting + task confirmation operations
  const saveMeetingAndTasks = useCallback(
    async ({ existingMeetingId = null, title, meetingDate, notes, draftTasks = [] }) => {
      const cleanTitle = (title || '').trim()
      if (!cleanTitle) {
        return { ok: false, error: 'Meeting title is required.' }
      }

      if (mode === 'api') {
        try {
          if (draftTasks.length === 0) {
            const mtg = await apiClient.createMeeting(apiBase, session.token, {
              title: cleanTitle,
              meeting_date: meetingDate,
              notes,
            })
            await loadWorkspaceFromApi(session)
            notify('Meeting notes saved.')
            return { ok: true, addedCount: 0, skippedCount: 0, meetingId: mtg.id }
          }

          const res = await apiClient.confirmTasks(apiBase, session.token, {
            meeting_id: existingMeetingId,
            title: cleanTitle,
            meeting_date: meetingDate,
            notes,
            tasks: draftTasks.map((d) => ({
              title: d.title,
              description: d.description || '',
              owner_id: d.ownerId || null,
              deadline: d.deadline || null,
              status: d.status || 'To Do',
              extraction_method: d.extractionMethod || 'rule_based',
              source_text: d.sourceText || d.sourceLine || '',
            })),
          })
          await loadWorkspaceFromApi(session)
          const addedCount = res.added_count || 0
          const skippedCount = res.skipped_count || 0
          if (addedCount > 0 && skippedCount > 0) {
            notify(`Saved ${addedCount} task(s); skipped ${skippedCount} duplicate(s).`)
          } else if (addedCount > 0) {
            notify(`Saved meeting and ${addedCount} action item(s).`)
          } else if (skippedCount > 0) {
            notify('All extracted tasks were already saved (duplicates prevented).', 'info')
          } else {
            notify('Meeting notes saved.')
          }
          return {
            ok: true,
            addedCount,
            skippedCount,
            meetingId: res.meeting.id,
          }
        } catch (err) {
          notify(err.message, 'error')
          return { ok: false, error: err.message }
        }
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
          extractionMethod: d.extractionMethod || 'rule_based',
          sourceText: d.sourceText || d.sourceLine || '',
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
        notify(`Saved ${addedCount} task(s); skipped ${skippedCount} duplicate(s).`)
      } else if (addedCount > 0) {
        notify(`Saved meeting and ${addedCount} action item(s).`)
      } else if (skippedCount > 0) {
        notify('All extracted tasks were already saved (duplicates prevented).', 'info')
      } else {
        notify('Meeting notes saved.')
      }

      return { ok: true, addedCount, skippedCount, meetingId }
    },
    [mode, apiBase, session, loadWorkspaceFromApi, state.tasks, state.meetings, notify]
  )

  const deleteMeeting = useCallback(
    async (meetingId, deleteLinkedTasks = false) => {
      const target = state.meetings.find((m) => m.id === meetingId)
      if (mode === 'api') {
        try {
          await apiClient.deleteMeeting(apiBase, session.token, meetingId)
          await loadWorkspaceFromApi(session)
          if (target) notify(`Deleted meeting "${target.title}"`, 'info')
        } catch (err) {
          notify(err.message, 'error')
        }
        return
      }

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
    [mode, apiBase, session, loadWorkspaceFromApi, state.meetings, notify]
  )

  // Task operations
  const addTask = useCallback(
    async ({ title, description = '', ownerId = null, meetingId = null, deadline = null, status = 'To Do' }) => {
      const cleanTitle = (title || '').trim()
      if (!cleanTitle) return { ok: false, error: 'Task title is required.' }

      if (mode === 'api') {
        try {
          const created = await apiClient.createTask(apiBase, session.token, {
            title: cleanTitle,
            description: description.trim(),
            owner_id: ownerId || null,
            meeting_id: meetingId || null,
            deadline: deadline || null,
            status,
            extraction_method: 'manual',
          })
          const mapped = mapTaskFromApi(created)
          setState((prev) => ({ ...prev, tasks: [mapped, ...prev.tasks] }))
          notify('Action item created')
          return { ok: true, task: mapped }
        } catch (err) {
          notify(err.message, 'error')
          return { ok: false, error: err.message }
        }
      }

      const now = new Date().toISOString()
      const newTask = {
        id: generateId('task'),
        meetingId: meetingId || null,
        title: cleanTitle,
        description: description.trim(),
        ownerId: ownerId || null,
        deadline: deadline || null,
        status,
        extractionMethod: 'manual',
        sourceText: '',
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
    [mode, apiBase, session, notify]
  )

  const updateTask = useCallback(
    async (taskId, updates) => {
      if (mode === 'api') {
        try {
          const isStatusOnly =
            updates.status !== undefined && Object.keys(updates).length === 1
          const updated = isStatusOnly
            ? await apiClient.updateTaskStatus(
                apiBase,
                session.token,
                taskId,
                updates.status
              )
            : await apiClient.updateTask(apiBase, session.token, taskId, {
                ...(updates.title !== undefined ? { title: updates.title.trim() } : {}),
                ...(updates.description !== undefined
                  ? { description: updates.description }
                  : {}),
                ...(updates.ownerId !== undefined ? { owner_id: updates.ownerId } : {}),
                ...(updates.meetingId !== undefined
                  ? { meeting_id: updates.meetingId }
                  : {}),
                ...(updates.deadline !== undefined ? { deadline: updates.deadline } : {}),
                ...(updates.status !== undefined ? { status: updates.status } : {}),
              })
          const mapped = mapTaskFromApi(updated)
          setState((prev) => ({
            ...prev,
            tasks: prev.tasks.map((t) => (t.id === taskId ? mapped : t)),
          }))
          if (isStatusOnly) {
            notify(`Status updated to "${updates.status}"`)
          } else {
            notify('Action item updated')
          }
        } catch (err) {
          notify(err.message, 'error')
        }
        return
      }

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
    [mode, apiBase, session, notify]
  )

  const deleteTask = useCallback(
    async (taskId) => {
      if (mode === 'api') {
        try {
          await apiClient.deleteTask(apiBase, session.token, taskId)
          setState((prev) => ({
            ...prev,
            tasks: prev.tasks.filter((t) => t.id !== taskId),
          }))
          notify('Action item deleted', 'info')
        } catch (err) {
          notify(err.message, 'error')
        }
        return
      }

      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== taskId),
      }))
      notify('Action item deleted', 'info')
    },
    [mode, apiBase, session, notify]
  )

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

  const isAdmin =
    mode === 'offline' || session?.membership?.access_role === 'ADMIN'

  const value = useMemo(
    () => ({
      ...state,
      mode,
      apiBase,
      apiBooting,
      backendInfo,
      session,
      isAdmin,
      toasts,
      dismissToast,
      notify,
      login,
      register,
      demoLogin,
      logout,
      switchToOfflineMode,
      connectToApiMode,
      addRole,
      deleteRole,
      addTeamMember,
      updateTeamMember,
      removeTeamMember,
      extractStructuredNotes,
      extractWithAiNotes,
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
      mode,
      apiBase,
      apiBooting,
      backendInfo,
      session,
      isAdmin,
      toasts,
      dismissToast,
      notify,
      login,
      register,
      demoLogin,
      logout,
      switchToOfflineMode,
      connectToApiMode,
      addRole,
      deleteRole,
      addTeamMember,
      updateTeamMember,
      removeTeamMember,
      extractStructuredNotes,
      extractWithAiNotes,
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
