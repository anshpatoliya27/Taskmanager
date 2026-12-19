import { describe, expect, it } from 'vitest'
import { createSampleData, getSampleMeetingDraft } from '../data/sampleData'
import { extractActionItems } from '../engine/extractionEngine'
import { isTaskOverdue, resolveDeadlineDate } from '../utils/dateUtils'

const roles = [
  { id: 'r1', name: 'Developer' },
  { id: 'r2', name: 'Designer' },
  { id: 'r3', name: 'QA Engineer' },
  { id: 'r4', name: 'Product Manager' },
]

const teamMembers = [
  { id: 'm1', name: 'Ansh', email: 'ansh@meetflow.io', role: 'Developer' },
  { id: 'm2', name: 'Kabir', email: 'kabir@meetflow.io', role: 'Developer' },
  { id: 'm3', name: 'Priya', email: 'priya@meetflow.io', role: 'QA Engineer' },
  { id: 'm4', name: 'Rahul', email: 'rahul@meetflow.io', role: 'Designer' },
  { id: 'm5', name: 'Meera', email: 'meera@meetflow.io', role: 'Product Manager' },
]

describe('extractionEngine', () => {
  it('extracts explicit owner, action, and explicit date patterns', () => {
    const notes = [
      'Ansh will complete the dashboard by December 22.',
      'Assign the landing page design to rahul by 25 December.',
      'Task: Prepare documentation | Owner: PRIYA | Deadline: 2026-12-25.',
    ].join('\n')

    const { items } = extractActionItems({
      notes,
      meetingDate: '2026-12-19',
      teamMembers,
      roles,
    })

    expect(items).toHaveLength(3)

    expect(items[0].title).toBe('Complete the dashboard')
    expect(items[0].ownerId).toBe('m1')
    expect(items[0].deadline).toBe('2026-12-22')
    expect(items[0].status).toBe('To Do')

    expect(items[1].title).toBe('Landing page design')
    expect(items[1].ownerId).toBe('m4')
    expect(items[1].deadline).toBe('2026-12-25')

    expect(items[2].title).toBe('Prepare documentation')
    expect(items[2].ownerId).toBe('m3')
    expect(items[2].deadline).toBe('2026-12-25')
  })

  it('resolves relative dates using the selected meeting date as reference', () => {
    // 2026-12-19 is a Saturday
    const notes = [
      'Priya needs to test the API by Friday.',
      'Ansh will deploy staging tomorrow.',
      'Rahul should finalize icons by next Monday.',
    ].join('\n')

    const { items } = extractActionItems({
      notes,
      meetingDate: '2026-12-19',
      teamMembers,
      roles,
    })

    expect(items).toHaveLength(3)
    expect(items[0].deadline).toBe('2026-12-25')
    expect(items[1].deadline).toBe('2026-12-20')
    expect(items[2].deadline).toBe('2026-12-21')
  })

  it('matches unique role to member and leaves ambiguous roles unassigned', () => {
    const notes = [
      'Product Manager: Publish the release checklist. Deadline: 2026-12-24.',
      'Developer: Complete API integration. Deadline: 2026-12-24.',
    ].join('\n')

    const { items } = extractActionItems({
      notes,
      meetingDate: '2026-12-19',
      teamMembers,
      roles,
    })

    expect(items).toHaveLength(2)

    // Unique Product Manager -> Meera (m5)
    expect(items[0].ownerId).toBe('m5')
    expect(items[0].ownerMatchReason).toBe('unique_role')
    expect(items[0].deadline).toBe('2026-12-24')

    // Multiple Developers (Ansh, Kabir) -> Unassigned with candidates
    expect(items[1].ownerId).toBeNull()
    expect(items[1].ownerMatchReason).toBe('ambiguous_role')
    expect(items[1].ambiguousCandidates.map((c) => c.id)).toEqual(['m1', 'm2'])
  })

  it('marks missing owners and missing/vague deadlines safely without fabricating', () => {
    const notes = [
      '- Update the privacy policy footer links.',
      '- Fix checkout validation ASAP.',
    ].join('\n')

    const { items } = extractActionItems({
      notes,
      meetingDate: '2026-12-19',
      teamMembers,
      roles,
    })

    expect(items).toHaveLength(2)
    expect(items[0].ownerId).toBeNull()
    expect(items[0].deadline).toBeNull()
    expect(items[1].ownerId).toBeNull()
    expect(items[1].deadline).toBeNull()
  })

  it('ignores non-actionable discussion lines and headers', () => {
    const notes = [
      'Attendees: Ansh, Priya, Rahul',
      'Agenda: Q4 release planning',
      'We discussed the Q4 roadmap and timeline.',
      'Everyone agreed the new dashboard looks cleaner.',
      '1. Ansh will complete the dashboard by December 22.',
    ].join('\n')

    const { items, skippedCount } = extractActionItems({
      notes,
      meetingDate: '2026-12-19',
      teamMembers,
      roles,
    })

    expect(items).toHaveLength(1)
    expect(skippedCount).toBe(4)
    expect(items[0].title).toBe('Complete the dashboard')
  })

  it('extracts all 7 actionable tasks from the built-in sample meeting draft while skipping headers/discussion', () => {
    const sample = createSampleData()
    const draft = getSampleMeetingDraft()

    const { items, skippedCount } = extractActionItems({
      notes: draft.notes,
      meetingDate: '2026-12-19',
      teamMembers: sample.teamMembers,
      roles: sample.roles,
    })

    expect(skippedCount).toBe(2)
    expect(items).toHaveLength(7)
    expect(items[0].ownerId).toBe('mem-ansh')
    expect(items[0].deadline).toBe('2026-12-22')
    expect(items[1].ownerId).toBe('mem-priya')
    expect(items[1].deadline).toBe('2026-12-25')
    expect(items[2].ownerId).toBe('mem-rahul')
    expect(items[2].deadline).toBe('2026-12-25')
    expect(items[3].ownerId).toBe('mem-meera')
    expect(items[3].deadline).toBe('2026-12-24')
    expect(items[4].ownerId).toBe('mem-priya')
    expect(items[4].deadline).toBe('2026-12-25')
    expect(items[5].ownerId).toBeNull()
    expect(items[5].ownerMatchReason).toBe('ambiguous_role')
    expect(items[5].deadline).toBe('2026-12-21')
    expect(items[6].ownerId).toBeNull()
    expect(items[6].deadline).toBeNull()
  })

  it('extracts multi-line Task/Owner/Deadline blocks and positional pipe rows', () => {
    const sample = createSampleData()
    const notes = [
      'Task: Complete dashboard',
      'Owner: Ansh',
      'Deadline: 2026-12-22',
      '',
      'Priya | Test the API | 2026-12-24',
      '- Backend Developer will integrate the API by December 24.',
    ].join('\n')

    const { items } = extractActionItems({
      notes,
      meetingDate: '2026-12-19',
      teamMembers: sample.teamMembers,
      roles: sample.roles,
    })

    expect(items).toHaveLength(3)
    expect(items[0].title).toBe('Complete dashboard')
    expect(items[0].ownerId).toBe('mem-ansh')
    expect(items[0].deadline).toBe('2026-12-22')
    expect(items[0].extractionMethod).toBe('rule_based')

    expect(items[1].title).toBe('Test the API')
    expect(items[1].ownerId).toBe('mem-priya')
    expect(items[1].deadline).toBe('2026-12-24')

    expect(items[2].title).toBe('Integrate the API')
    expect(items[2].mentionedRole).toBe('Backend Developer')
    expect(items[2].deadline).toBe('2026-12-24')
  })
})

describe('dateUtils', () => {
  it('never marks Completed tasks as overdue', () => {
    expect(
      isTaskOverdue({ status: 'Completed', deadline: '2026-12-01' }, '2026-12-19')
    ).toBe(false)
    expect(
      isTaskOverdue({ status: 'To Do', deadline: '2026-12-18' }, '2026-12-19')
    ).toBe(true)
    expect(
      isTaskOverdue({ status: 'In Progress', deadline: null }, '2026-12-19')
    ).toBe(false)
  })

  it('returns null for vague deadlines', () => {
    expect(resolveDeadlineDate('ASAP', '2026-12-19')).toBeNull()
    expect(resolveDeadlineDate('TBD', '2026-12-19')).toBeNull()
  })
})
