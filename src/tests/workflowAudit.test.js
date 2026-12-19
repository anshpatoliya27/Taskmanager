import { describe, expect, it } from 'vitest'
import { extractActionItems } from '../engine/extractionEngine'
import { generateId, storageService } from '../services/storageService'
import { isTaskOverdue } from '../utils/dateUtils'

function createMemoryStorage() {
  const store = new Map()
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  }
}

describe('End-to-End MeetFlow 15-Step Workflow Audit', () => {
  it('verifies roles, members, extraction, review/edit, deduplication, task CRUD, member deletion safety, persistence, and stats', () => {
    const memoryStorage = createMemoryStorage()
    let state = storageService.loadState(memoryStorage)

    // 1. Create custom roles
    const customRole = { id: generateId('role'), name: 'DevOps Engineer' }
    state = { ...state, roles: [...state.roles, customRole] }
    expect(state.roles.some((r) => r.name === 'DevOps Engineer')).toBe(true)

    // 2. Add team members (2 Developers for ambiguity, 1 unique DevOps Engineer, 1 QA, 1 Designer)
    const ansh = { id: 'm-ansh', name: 'Ansh', email: 'ansh@team.io', role: 'Developer' }
    const kabir = { id: 'm-kabir', name: 'Kabir', email: 'kabir@team.io', role: 'Developer' }
    const priya = { id: 'm-priya', name: 'Priya', email: 'priya@team.io', role: 'QA Engineer' }
    const rahul = { id: 'm-rahul', name: 'Rahul', email: 'rahul@team.io', role: 'Designer' }
    const sara = { id: 'm-sara', name: 'Sara', email: '', role: 'DevOps Engineer' }
    state = { ...state, teamMembers: [ansh, kabir, priya, rahul, sara] }

    // 3. Enter meeting notes & 4-8. Extract multiple action items
    const meetingDate = '2026-12-19' // Saturday
    const notes = [
      'Attendees: Ansh, Kabir, Priya, Rahul, Sara',
      'We discussed the release timeline and agreed on the scope.',
      '- **Ansh** will complete the dashboard, by December 22.',
      '- Priya needs to test the API by Friday.',
      '- Assign the landing page design to rahul by 25 December.',
      '- DevOps Engineer: Configure zero-downtime deploy. Deadline: 2026-12-24.',
      '- Developer: Refactor auth middleware by next Monday.',
      '- Task: Prepare release docs | Owner: Priya | Deadline: 2026-12-25.',
      '- Audit cookie banner ASAP.',
      '- Verify leap check by 2026-02-30.',
    ].join('\n')

    const { items, skippedCount } = extractActionItems({
      notes,
      meetingDate,
      teamMembers: state.teamMembers,
      roles: state.roles,
    })

    // 2 discussion/header lines skipped; 8 actionable lines extracted
    expect(skippedCount).toBe(2)
    expect(items).toHaveLength(8)

    // 5. Match owners by name (case-insensitive, markdown bold stripped, trailing comma stripped)
    expect(items[0].title).toBe('Complete the dashboard')
    expect(items[0].ownerId).toBe('m-ansh')
    expect(items[0].deadline).toBe('2026-12-22')

    expect(items[1].ownerId).toBe('m-priya')
    expect(items[1].deadline).toBe('2026-12-25') // Friday from Sat Dec 19

    expect(items[2].ownerId).toBe('m-rahul')
    expect(items[2].deadline).toBe('2026-12-25')

    // 6. Match owner by unique role
    expect(items[3].ownerId).toBe('m-sara')
    expect(items[3].ownerMatchReason).toBe('unique_role')
    expect(items[3].deadline).toBe('2026-12-24')

    // 8. Ambiguous role (2 Developers) -> Unassigned with candidates
    expect(items[4].ownerId).toBeNull()
    expect(items[4].ownerMatchReason).toBe('ambiguous_role')
    expect(items[4].ambiguousCandidates.map((c) => c.id)).toEqual(['m-ansh', 'm-kabir'])
    expect(items[4].deadline).toBe('2026-12-21') // next Monday from Sat Dec 19

    // Structured pipe format
    expect(items[5].title).toBe('Prepare release docs')
    expect(items[5].ownerId).toBe('m-priya')
    expect(items[5].deadline).toBe('2026-12-25')

    // Missing owner + vague ASAP deadline -> null / Not Set
    expect(items[6].ownerId).toBeNull()
    expect(items[6].deadline).toBeNull()

    // Invalid calendar date 2026-02-30 -> safely null
    expect(items[7].deadline).toBeNull()

    // 9. Review & edit extracted tasks (assign ambiguous Developer task to Kabir, remove invalid-date row)
    const reviewed = items
      .slice(0, 7)
      .map((item, idx) =>
        idx === 4 ? { ...item, ownerId: 'm-kabir', title: 'Refactor auth middleware cleanly' } : item
      )

    // 10. Confirm & save tasks + duplicate prevention on re-confirmation
    const meetingId = 'mtg-audit-1'
    const meeting = {
      id: meetingId,
      title: 'Q4 Audit Sync',
      meetingDate,
      notes,
      createdAt: '2026-12-19T10:00:00.000Z',
    }
    const candidateTasks = reviewed.map((d, i) => ({
      id: `task-${i + 1}`,
      meetingId,
      title: d.title,
      description: d.description,
      ownerId: d.ownerId,
      deadline: d.deadline,
      status: d.status,
      createdAt: '2026-12-19T10:00:00.000Z',
      updatedAt: '2026-12-19T10:00:00.000Z',
    }))

    const firstConfirm = storageService.deduplicateTasks(state.tasks, candidateTasks)
    expect(firstConfirm.added).toHaveLength(7)
    expect(firstConfirm.skippedCount).toBe(0)

    state = {
      ...state,
      meetings: [meeting],
      tasks: firstConfirm.added,
    }

    // Re-confirming the exact same batch skips all 7 duplicates
    const secondConfirm = storageService.deduplicateTasks(state.tasks, candidateTasks)
    expect(secondConfirm.added).toHaveLength(0)
    expect(secondConfirm.skippedCount).toBe(7)

    // 11. Change task statuses + verify overdue behavior
    // Add an overdue task (deadline 2026-12-15 vs ref 2026-12-19)
    const overdueTask = {
      id: 'task-overdue',
      meetingId,
      title: 'Submit security audit',
      description: '',
      ownerId: 'm-ansh',
      deadline: '2026-12-15',
      status: 'To Do',
      createdAt: '2026-12-10T10:00:00.000Z',
      updatedAt: '2026-12-10T10:00:00.000Z',
    }
    state = { ...state, tasks: [...state.tasks, overdueTask] }

    expect(isTaskOverdue(state.tasks.find((t) => t.id === 'task-overdue'), '2026-12-19')).toBe(true)

    // Move task-1 to In Progress, task-overdue to Completed -> Completed must NOT be overdue
    state = {
      ...state,
      tasks: state.tasks.map((t) => {
        if (t.id === 'task-1') return { ...t, status: 'In Progress' }
        if (t.id === 'task-overdue') return { ...t, status: 'Completed' }
        return t
      }),
    }
    expect(isTaskOverdue(state.tasks.find((t) => t.id === 'task-overdue'), '2026-12-19')).toBe(false)

    // 12. Filter and search tasks
    const priyaTasks = state.tasks.filter((t) => t.ownerId === 'm-priya')
    expect(priyaTasks).toHaveLength(2)
    const unassignedTasks = state.tasks.filter((t) => !t.ownerId)
    expect(unassignedTasks).toHaveLength(1)
    const searchAuth = state.tasks.filter((t) =>
      t.title.toLowerCase().includes('middleware')
    )
    expect(searchAuth).toHaveLength(1)

    // 13. Edit and delete tasks
    state = {
      ...state,
      tasks: state.tasks
        .map((t) => (t.id === 'task-7' ? { ...t, title: 'Audit cookie banner v2' } : t))
        .filter((t) => t.id !== 'task-2'),
    }
    expect(state.tasks.find((t) => t.id === 'task-7').title).toBe('Audit cookie banner v2')
    expect(state.tasks.find((t) => t.id === 'task-2')).toBeUndefined()

    // 14. Delete team member (Kabir) and verify tasks remain intact with ownerId = null, then persist & reload
    state = {
      ...state,
      teamMembers: state.teamMembers.filter((m) => m.id !== 'm-kabir'),
      tasks: state.tasks.map((t) =>
        t.ownerId === 'm-kabir' ? { ...t, ownerId: null } : t
      ),
    }

    storageService.saveState(state, memoryStorage)
    const reloaded = storageService.loadState(memoryStorage)

    expect(reloaded.teamMembers.find((m) => m.id === 'm-kabir')).toBeUndefined()
    const kabirReassignedTask = reloaded.tasks.find((t) => t.id === 'task-5')
    expect(kabirReassignedTask).toBeDefined()
    expect(kabirReassignedTask.ownerId).toBeNull()

    // 15. Verify dashboard statistics dynamically from reloaded tasks
    const stats = {
      total: reloaded.tasks.length,
      todo: reloaded.tasks.filter((t) => t.status === 'To Do').length,
      inProgress: reloaded.tasks.filter((t) => t.status === 'In Progress').length,
      completed: reloaded.tasks.filter((t) => t.status === 'Completed').length,
      overdue: reloaded.tasks.filter((t) => isTaskOverdue(t, '2026-12-19')).length,
    }
    expect(stats.total).toBe(7)
    expect(stats.todo).toBe(5)
    expect(stats.inProgress).toBe(1)
    expect(stats.completed).toBe(1)
    expect(stats.overdue).toBe(0)
  })
})
