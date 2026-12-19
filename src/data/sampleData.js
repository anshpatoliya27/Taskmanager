import { addDaysISO, getTodayISO } from '../utils/dateUtils'

export const STRUCTURED_NOTES_TEMPLATE = `Agenda: Sprint Sync (Optional header - ignored)

Task: Complete dashboard
Owner: Ansh
Deadline: 2026-12-22

Priya | Test the API endpoints | 2026-12-24

- Backend Developer will integrate the API by December 24.
- QA Engineer will test the application by Friday.
- Assign the landing page design to Rahul by 25 December.`

export function createSampleData() {
  const today = getTodayISO()
  const yesterday = addDaysISO(today, -1)
  const twoDaysAgo = addDaysISO(today, -2)

  const roles = [
    { id: 'role-dev', name: 'Developer' },
    { id: 'role-bdev', name: 'Backend Developer' },
    { id: 'role-design', name: 'Designer' },
    { id: 'role-pm', name: 'Product Manager' },
    { id: 'role-qa', name: 'QA Engineer' },
    { id: 'role-mkt', name: 'Marketing Manager' },
  ]

  const teamMembers = [
    {
      id: 'mem-ansh',
      name: 'Ansh',
      email: 'ansh@meetflow.io',
      role: 'Developer',
      accessRole: 'MEMBER',
    },
    {
      id: 'mem-priya',
      name: 'Priya',
      email: 'priya@meetflow.io',
      role: 'QA Engineer',
      accessRole: 'MEMBER',
    },
    {
      id: 'mem-rahul',
      name: 'Rahul',
      email: 'rahul@meetflow.io',
      role: 'Designer',
      accessRole: 'MEMBER',
    },
    {
      id: 'mem-meera',
      name: 'Meera',
      email: 'meera@meetflow.io',
      role: 'Product Manager',
      accessRole: 'ADMIN',
    },
    {
      id: 'mem-kabir',
      name: 'Kabir',
      email: 'kabir@meetflow.io',
      role: 'Developer',
      accessRole: 'MEMBER',
    },
  ]

  const meetings = [
    {
      id: 'mtg-sprint-sync',
      title: 'Q4 Release Readiness Sync',
      meetingDate: twoDaysAgo,
      notes: [
        'Attendees: Ansh, Priya, Rahul, Meera, Kabir',
        'We reviewed customer feedback from the beta cohort and agreed the onboarding flow feels cleaner.',
        '- Ansh will complete the dashboard analytics cards by tomorrow.',
        '- Priya needs to test the API rate limiter by Friday.',
        '- Assign the landing page design refresh to Rahul by 25 December.',
        '- Product Manager: Publish the Q4 launch checklist. Deadline: 2026-12-24.',
        '- Task: Prepare release documentation | Owner: Priya | Deadline: 2026-12-25.',
        '- Developer: Resolve WebSocket reconnect edge case before release.',
      ].join('\n'),
      createdAt: `${twoDaysAgo}T09:30:00.000Z`,
    },
  ]

  const tasks = [
    {
      id: 'task-1',
      meetingId: 'mtg-sprint-sync',
      title: 'Complete the dashboard analytics cards',
      description: 'Ansh will complete the dashboard analytics cards by tomorrow.',
      ownerId: 'mem-ansh',
      deadline: yesterday,
      status: 'In Progress',
      extractionMethod: 'rule_based',
      sourceText: 'Ansh will complete the dashboard analytics cards by tomorrow.',
      createdAt: `${twoDaysAgo}T09:35:00.000Z`,
      updatedAt: `${yesterday}T14:00:00.000Z`,
    },
    {
      id: 'task-2',
      meetingId: 'mtg-sprint-sync',
      title: 'Test the API rate limiter',
      description: 'Priya needs to test the API rate limiter by Friday.',
      ownerId: 'mem-priya',
      deadline: addDaysISO(today, 3),
      status: 'To Do',
      extractionMethod: 'rule_based',
      sourceText: 'Priya needs to test the API rate limiter by Friday.',
      createdAt: `${twoDaysAgo}T09:35:00.000Z`,
      updatedAt: `${twoDaysAgo}T09:35:00.000Z`,
    },
    {
      id: 'task-3',
      meetingId: 'mtg-sprint-sync',
      title: 'Complete landing page design refresh',
      description: 'Assign the landing page design refresh to Rahul by 25 December.',
      ownerId: 'mem-rahul',
      deadline: '2026-12-25',
      status: 'Completed',
      extractionMethod: 'rule_based',
      sourceText: 'Assign the landing page design refresh to Rahul by 25 December.',
      createdAt: `${twoDaysAgo}T09:35:00.000Z`,
      updatedAt: `${yesterday}T17:15:00.000Z`,
    },
    {
      id: 'task-4',
      meetingId: 'mtg-sprint-sync',
      title: 'Publish the Q4 launch checklist',
      description: 'Product Manager: Publish the Q4 launch checklist. Deadline: 2026-12-24.',
      ownerId: 'mem-meera',
      deadline: '2026-12-24',
      status: 'To Do',
      extractionMethod: 'rule_based',
      sourceText: 'Product Manager: Publish the Q4 launch checklist. Deadline: 2026-12-24.',
      createdAt: `${twoDaysAgo}T09:35:00.000Z`,
      updatedAt: `${twoDaysAgo}T09:35:00.000Z`,
    },
  ]

  return { roles, teamMembers, meetings, tasks }
}

export function getSampleMeetingDraft() {
  const today = getTodayISO()
  return {
    title: 'Weekly Product & Engineering Sync',
    meetingDate: today,
    notes: [
      'Agenda: API readiness, landing page updates, and QA sign-off',
      'We discussed overall Q4 customer retention trends and reviewed last week metrics.',
      '1. Ansh will complete the dashboard by December 22.',
      '2. Priya needs to test the API by Friday.',
      '3. Assign the landing page design to Rahul by 25 December.',
      '4. Product Manager: Finalize release notes and changelog. Deadline: 2026-12-24.',
      '5. Task: Prepare documentation | Owner: Priya | Deadline: 2026-12-25.',
      '6. Developer: Investigate memory spike in background worker by next Monday.',
      '7. Update privacy policy footer links before production launch.',
    ].join('\n'),
  }
}
