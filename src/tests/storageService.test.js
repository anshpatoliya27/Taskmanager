import { describe, expect, it } from 'vitest'
import { STORAGE_KEY, sanitizeState, storageService } from '../services/storageService'

function createMemoryStorage() {
  const map = new Map()
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  }
}

describe('storageService', () => {
  it('safely handles missing or corrupted localStorage data', () => {
    const store = createMemoryStorage()
    expect(storageService.loadState(store).tasks).toEqual([])

    store.setItem(STORAGE_KEY, '{corrupted json')
    const recovered = storageService.loadState(store)
    expect(recovered.roles.length).toBeGreaterThan(0)
    expect(recovered.teamMembers).toEqual([])
    expect(recovered.tasks).toEqual([])
  })

  it('persists and reloads state cleanly', () => {
    const store = createMemoryStorage()
    const state = {
      roles: [{ id: 'r1', name: 'Developer' }],
      teamMembers: [{ id: 'm1', name: 'Ansh', email: '', role: 'Developer' }],
      meetings: [
        {
          id: 'mtg-1',
          title: 'Sprint Sync',
          meetingDate: '2026-12-19',
          notes: 'Notes',
          createdAt: '2026-12-19T10:00:00.000Z',
        },
      ],
      tasks: [
        {
          id: 't1',
          meetingId: 'mtg-1',
          title: 'Build dashboard',
          description: '',
          ownerId: 'm1',
          deadline: '2026-12-22',
          status: 'To Do',
          createdAt: '2026-12-19T10:00:00.000Z',
          updatedAt: '2026-12-19T10:00:00.000Z',
        },
      ],
    }

    storageService.saveState(state, store)
    const reloaded = storageService.loadState(store)
    expect(reloaded.teamMembers).toHaveLength(1)
    expect(reloaded.tasks[0].title).toBe('Build dashboard')
  })

  it('prevents duplicate tasks for the same meeting', () => {
    const existing = [
      { id: 't1', meetingId: 'mtg-1', title: 'Complete the dashboard' },
    ]
    const candidates = [
      { id: 't2', meetingId: 'mtg-1', title: 'complete   the dashboard' },
      { id: 't3', meetingId: 'mtg-1', title: 'Test the API' },
    ]

    const { added, skippedCount } = storageService.deduplicateTasks(
      existing,
      candidates
    )

    expect(skippedCount).toBe(1)
    expect(added).toHaveLength(1)
    expect(added[0].title).toBe('Test the API')
  })

  it('sanitizes invalid task statuses and dangling owner/meeting references', () => {
    const clean = sanitizeState({
      roles: [],
      teamMembers: [{ id: 'm1', name: 'Ansh', email: '', role: 'Dev' }],
      meetings: [],
      tasks: [
        {
          id: 't1',
          meetingId: 'missing-mtg',
          title: 'Fix bug',
          ownerId: 'missing-member',
          status: 'InvalidStatus',
        },
      ],
    })

    expect(clean.tasks[0].meetingId).toBeNull()
    expect(clean.tasks[0].ownerId).toBeNull()
    expect(clean.tasks[0].status).toBe('To Do')
  })
})
