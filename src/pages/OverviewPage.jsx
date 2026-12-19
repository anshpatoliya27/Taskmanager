import { useMemo, useState } from 'react'
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  Copy,
  Download,
  FileText,
  ListTodo,
  Sparkles,
  Users,
  Wand2,
} from 'lucide-react'
import { ActionItemsTable } from '../components/ActionItemsTable'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { ExtractionReviewPanel } from '../components/ExtractionReviewPanel'
import { StatusDot } from '../components/StatusBadge'
import { TaskModal } from '../components/TaskModal'
import { useApp } from '../context/AppContext'
import { STRUCTURED_NOTES_TEMPLATE } from '../data/sampleData'
import { useExtractionDraft } from '../hooks/useExtractionDraft'
import { formatDisplayDate, isTaskOverdue } from '../utils/dateUtils'

const STATUS_FILTERS = ['All', 'To Do', 'In Progress', 'Completed', 'Overdue']

export function OverviewPage({ onNavigate, onSelectMeeting }) {
  const {
    tasks,
    meetings,
    teamMembers,
    mode,
    isAdmin,
    notify,
    updateTask,
    deleteTask,
    loadDemoWorkspace,
  } = useApp()

  const draft = useExtractionDraft()
  const [statusFilter, setStatusFilter] = useState('All')
  const [editingTask, setEditingTask] = useState(null)
  const [taskToDelete, setTaskToDelete] = useState(null)

  const stats = useMemo(() => {
    let todo = 0
    let inProgress = 0
    let completed = 0
    let overdue = 0
    for (const t of tasks) {
      if (t.status === 'To Do') todo += 1
      else if (t.status === 'In Progress') inProgress += 1
      else if (t.status === 'Completed') completed += 1
      if (isTaskOverdue(t)) overdue += 1
    }
    return {
      total: tasks.length,
      todo,
      inProgress,
      completed,
      overdue,
    }
  }, [tasks])

  const filteredTasks = useMemo(() => {
    if (statusFilter === 'All') return tasks
    if (statusFilter === 'Overdue') return tasks.filter((t) => isTaskOverdue(t))
    return tasks.filter((t) => t.status === statusFilter)
  }, [tasks, statusFilter])

  const recentMeetings = useMemo(() => meetings.slice(0, 5), [meetings])

  const isEmptyWorkspace =
    mode === 'offline' &&
    teamMembers.length === 0 &&
    meetings.length === 0 &&
    tasks.length === 0

  const handleCopyTemplate = async () => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(STRUCTURED_NOTES_TEMPLATE)
      }
      draft.setNotes(STRUCTURED_NOTES_TEMPLATE)
      notify('Structured template inserted & copied', 'info')
    } catch {
      draft.setNotes(STRUCTURED_NOTES_TEMPLATE)
      notify('Structured template inserted', 'info')
    }
  }

  const handleDownloadTemplate = () => {
    const blob = new Blob([STRUCTURED_NOTES_TEMPLATE], {
      type: 'text/plain;charset=utf-8',
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'meetflow-structured-template.txt'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Overview
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            {isAdmin
              ? 'Turn meeting notes into clear, assigned action items.'
              : 'Track your assigned tasks, deadlines, and progress.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isEmptyWorkspace && (
            <button
              type="button"
              onClick={loadDemoWorkspace}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#1E3A5F]" />
              Load Sample Data
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('team')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200/90 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
          >
            <Users className="h-3.5 w-3.5 text-slate-400" />
            Team ({teamMembers.length})
          </button>
        </div>
      </div>

      {/* Metrics Summary Strip */}
      <div className="grid grid-cols-2 divide-y divide-slate-100 rounded-xl border border-slate-200/80 bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="px-5 py-3.5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Total Tasks</span>
            <ListTodo className="h-3.5 w-3.5 text-slate-400" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="tabular-nums text-2xl font-semibold tracking-tight text-slate-900">
              {stats.total}
            </span>
            {stats.overdue > 0 && (
              <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[11px] font-medium text-rose-700">
                <AlertCircle className="h-3 w-3" />
                {stats.overdue} overdue
              </span>
            )}
          </div>
        </div>

        <div className="px-5 py-3.5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>To Do</span>
            <StatusDot status="To Do" />
          </div>
          <p className="tabular-nums mt-1.5 text-2xl font-semibold tracking-tight text-slate-900">
            {stats.todo}
          </p>
        </div>

        <div className="px-5 py-3.5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>In Progress</span>
            <StatusDot status="In Progress" />
          </div>
          <p className="tabular-nums mt-1.5 text-2xl font-semibold tracking-tight text-slate-900">
            {stats.inProgress}
          </p>
        </div>

        <div className="px-5 py-3.5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Completed</span>
            <StatusDot status="Completed" />
          </div>
          <p className="tabular-nums mt-1.5 text-2xl font-semibold tracking-tight text-slate-900">
            {stats.completed}
          </p>
        </div>
      </div>

      {/* Primary Workspace: Meeting Notes Input + Recent Meetings */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {isAdmin ? (
          <div className="rounded-xl border border-slate-200/80 bg-white p-5 lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Meeting Notes Extractor
                </h2>
                <p className="text-xs text-slate-500">
                  Paste structured notes to extract tasks, owners, and deadlines.
                </p>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleCopyTemplate}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
                  title="Insert & copy structured template"
                >
                  <Copy className="h-3 w-3" />
                  Template
                </button>
                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
                  title="Download structured template (.txt)"
                >
                  <Download className="h-3 w-3" />
                  .txt
                </button>
                <button
                  type="button"
                  onClick={draft.loadSampleMeeting}
                  className="rounded-md px-2 py-1 text-xs font-medium text-[#1E3A5F] transition-colors hover:bg-[#EFF3F8]"
                >
                  Sample Notes
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {draft.validationError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {draft.validationError}
                </div>
              )}

              {draft.aiError && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  {draft.aiError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Meeting Title
                  </label>
                  <input
                    type="text"
                    value={draft.title}
                    onChange={(e) => draft.setTitle(e.target.value)}
                    placeholder="e.g., Weekly Product Sync"
                    className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-1.5 text-[13px] text-slate-900 placeholder:text-slate-400 focus:border-[#1E3A5F] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Meeting Date
                  </label>
                  <input
                    type="date"
                    value={draft.meetingDate}
                    onChange={(e) => draft.setMeetingDate(e.target.value)}
                    className="tabular-nums w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-1.5 text-[13px] text-slate-900 focus:border-[#1E3A5F] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <textarea
                  rows={4}
                  value={draft.notes}
                  onChange={(e) => draft.setNotes(e.target.value)}
                  aria-label="Meeting Notes"
                  placeholder={`Task: Complete dashboard\nOwner: Ansh\nDeadline: 2026-12-22\n\nOr: Ansh | Complete dashboard | 2026-12-22\nOr: - Backend Developer will integrate the API by December 24.`}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2.5 text-[13px] text-slate-900 placeholder:text-slate-400 focus:border-[#1E3A5F] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <span className="text-[11px] text-slate-400">
                  Rule-based extraction works offline without an AI key.
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={draft.analyzingAi || draft.extracting}
                    onClick={draft.runAiExtraction}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:opacity-60"
                  >
                    <Wand2 className="h-3.5 w-3.5 text-slate-400" />
                    {draft.analyzingAi ? 'Analyzing...' : 'Analyze with AI'}
                  </button>
                  <button
                    type="button"
                    disabled={draft.extracting || draft.analyzingAi}
                    onClick={draft.runExtraction}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A5F] px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#162C49] disabled:opacity-60"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {draft.extracting ? 'Extracting...' : 'Extract Action Items'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200/80 bg-white p-5 lg:col-span-2">
            <h2 className="text-sm font-semibold text-slate-900">
              Member Workspace
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
              You are signed in as a team member. Review your assigned tasks, check deadlines, and update task progress below. Workspace administrators manage meetings and team extraction.
            </p>
          </div>
        )}

        {/* Recent Meetings Panel */}
        <div className="flex flex-col rounded-xl border border-slate-200/80 bg-white p-5">
          <div className="flex items-center justify-between pb-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Recent Meetings
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('meetings')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#1E3A5F] hover:underline"
            >
              All
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          {recentMeetings.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
              <FileText className="h-5 w-5 text-slate-300" />
              <p className="mt-2 text-xs font-medium text-slate-600">
                No meetings saved yet
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400">
                Processed meetings appear here.
              </p>
            </div>
          ) : (
            <ul className="space-y-1.5">
              {recentMeetings.map((mtg) => {
                const linkedTasks = tasks.filter((t) => t.meetingId === mtg.id)
                const doneCount = linkedTasks.filter(
                  (t) => t.status === 'Completed'
                ).length

                return (
                  <li key={mtg.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectMeeting?.(mtg.id)
                        onNavigate('meetings')
                      }}
                      className="group w-full rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-slate-50"
                    >
                      <p className="truncate text-[13px] font-medium text-slate-800 group-hover:text-[#1E3A5F]">
                        {mtg.title}
                      </p>
                      <div className="mt-0.5 flex items-center justify-between text-[11px] text-slate-400">
                        <span className="tabular-nums inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {formatDisplayDate(mtg.meetingDate)}
                        </span>
                        <span className="tabular-nums text-slate-500">
                          {doneCount}/{linkedTasks.length} done
                        </span>
                      </div>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </div>

      {/* Inline Editable Extraction Review */}
      {isAdmin && (
        <ExtractionReviewPanel
          draftItems={draft.draftItems}
          skippedCount={draft.skippedCount}
          extractionMethod={draft.extractionMethod}
          suggestion={draft.suggestion}
          teamMembers={teamMembers}
          isConfirmed={draft.isConfirmed}
          onUpdateItem={draft.updateDraftItem}
          onRemoveItem={draft.removeDraftItem}
          onAddManualDraft={draft.addManualDraftItem}
          onConfirmSave={draft.confirmSave}
          onDiscard={draft.discardDraft}
        />
      )}

      {/* Action Items Section */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-sm font-semibold text-slate-900">
              {isAdmin ? 'Action Items' : 'My Assigned Action Items'}
            </h2>
            <div className="inline-flex flex-wrap items-center rounded-lg bg-slate-100 p-0.5">
              {STATUS_FILTERS.map((filter) => {
                const active = statusFilter === filter
                return (
                  <button
                    key={filter}
                    type="button"
                    onClick={() => setStatusFilter(filter)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      active
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {filter}
                    {filter === 'Overdue' && stats.overdue > 0
                      ? ` (${stats.overdue})`
                      : ''}
                  </button>
                )
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('tasks')}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#1E3A5F] hover:underline"
          >
            Full table
            <ArrowRight className="h-3 w-3" />
          </button>
        </div>

        <ActionItemsTable
          tasks={filteredTasks}
          teamMembers={teamMembers}
          meetings={meetings}
          canEdit={isAdmin}
          onStatusChange={(id, status) => updateTask(id, { status })}
          onEdit={isAdmin ? (task) => setEditingTask(task) : undefined}
          onDelete={isAdmin ? (task) => setTaskToDelete(task) : undefined}
          emptyTitle={
            statusFilter === 'All'
              ? 'No action items yet'
              : `No ${statusFilter.toLowerCase()} action items`
          }
          emptyDescription={
            statusFilter === 'All'
              ? isAdmin
                ? 'Paste meeting notes above and click Extract Action Items, or load sample data.'
                : 'No tasks are currently assigned to your account.'
              : 'Select another status filter above to view tasks.'
          }
        />
      </div>

      <TaskModal
        open={Boolean(editingTask)}
        task={editingTask}
        teamMembers={teamMembers}
        meetings={meetings}
        onSave={async (updates) => {
          await updateTask(editingTask.id, updates)
          setEditingTask(null)
        }}
        onClose={() => setEditingTask(null)}
      />

      <ConfirmDialog
        open={Boolean(taskToDelete)}
        title="Delete Action Item"
        message={`Delete "${taskToDelete?.title}"? This action cannot be undone.`}
        confirmLabel="Delete Task"
        onConfirm={async () => {
          await deleteTask(taskToDelete.id)
          setTaskToDelete(null)
        }}
        onCancel={() => setTaskToDelete(null)}
      />
    </div>
  )
}
