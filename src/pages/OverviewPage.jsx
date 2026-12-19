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
      notify('Structured meeting notes template applied & copied', 'info')
    } catch {
      draft.setNotes(STRUCTURED_NOTES_TEMPLATE)
      notify('Structured meeting notes template inserted', 'info')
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
    <div className="space-y-4">
      {/* Compact Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-slate-900">
            Overview
          </h1>
          <p className="text-xs text-slate-500">
            {isAdmin
              ? 'Capture meeting notes, confirm extracted tasks, and track team follow-through.'
              : 'View your assigned tasks, deadlines, and update progress.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isEmptyWorkspace && (
            <button
              type="button"
              onClick={loadDemoWorkspace}
              className="inline-flex items-center gap-1.5 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#1E3A5F]" />
              Load Sample Team &amp; Meeting
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('team')}
            className="inline-flex items-center gap-1.5 rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Users className="h-3.5 w-3.5 text-slate-400" />
            Team ({teamMembers.length})
          </button>
        </div>
      </div>

      {/* Compact Metrics Strip */}
      <div className="grid grid-cols-2 divide-y divide-slate-200 rounded-md border border-slate-200 bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="px-4 py-2.5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Total Tasks</span>
            <ListTodo className="h-3.5 w-3.5 text-slate-400" />
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="tabular-nums text-xl font-semibold text-slate-900">
              {stats.total}
            </span>
            {stats.overdue > 0 && (
              <span className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[11px] font-medium text-rose-700">
                <AlertCircle className="h-3 w-3" />
                {stats.overdue} overdue
              </span>
            )}
          </div>
        </div>

        <div className="px-4 py-2.5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>To Do</span>
            <StatusDot status="To Do" />
          </div>
          <p className="tabular-nums mt-1 text-xl font-semibold text-slate-900">
            {stats.todo}
          </p>
        </div>

        <div className="px-4 py-2.5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>In Progress</span>
            <StatusDot status="In Progress" />
          </div>
          <p className="tabular-nums mt-1 text-xl font-semibold text-slate-900">
            {stats.inProgress}
          </p>
        </div>

        <div className="px-4 py-2.5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Completed</span>
            <StatusDot status="Completed" />
          </div>
          <p className="tabular-nums mt-1 text-xl font-semibold text-slate-900">
            {stats.completed}
          </p>
        </div>
      </div>

      {/* Primary Workspace: Meeting Notes Input + Recent Meetings */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {isAdmin ? (
          <div className="rounded-md border border-slate-200 bg-white p-4 lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
              <div>
                <h2 className="text-[13px] font-semibold text-slate-900">
                  Extract Tasks from Meeting Notes
                </h2>
                <p className="text-xs text-slate-500">
                  Deterministic structured extraction runs by default; optional AI fallback is available for unstructured notes.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleCopyTemplate}
                  className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  title="Insert & copy structured template"
                >
                  <Copy className="h-3 w-3 text-slate-400" />
                  Template
                </button>
                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  title="Download structured template (.txt)"
                >
                  <Download className="h-3 w-3 text-slate-400" />
                  .txt
                </button>
                <button
                  type="button"
                  onClick={draft.loadSampleMeeting}
                  className="rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Load Sample Meeting
                </button>
              </div>
            </div>

            <div className="mt-3 space-y-2.5">
              {draft.validationError && (
                <div className="rounded border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs text-rose-700">
                  {draft.validationError}
                </div>
              )}

              {draft.aiError && (
                <div className="rounded border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs text-amber-900">
                  {draft.aiError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Meeting Title
                  </label>
                  <input
                    type="text"
                    value={draft.title}
                    onChange={(e) => draft.setTitle(e.target.value)}
                    placeholder="e.g., Weekly Product Sync"
                    className="w-full rounded border border-slate-200 px-2.5 py-1.5 text-[13px] text-slate-900 placeholder:text-slate-400 focus:border-[#1E3A5F] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Meeting Date
                  </label>
                  <input
                    type="date"
                    value={draft.meetingDate}
                    onChange={(e) => draft.setMeetingDate(e.target.value)}
                    className="tabular-nums w-full rounded border border-slate-200 px-2.5 py-1.5 text-[13px] text-slate-900 focus:border-[#1E3A5F] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Meeting Notes
                </label>
                <textarea
                  rows={4}
                  value={draft.notes}
                  onChange={(e) => draft.setNotes(e.target.value)}
                  placeholder={`Supported structured formats:\nTask: Complete dashboard\nOwner: Ansh\nDeadline: 2026-12-22\n\nOr: Ansh | Complete dashboard | 2026-12-22\nOr: - Backend Developer will integrate the API by December 24.`}
                  className="w-full rounded border border-slate-200 px-2.5 py-2 text-[13px] text-slate-900 placeholder:text-slate-400 focus:border-[#1E3A5F] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <span className="text-[11px] text-slate-500">
                  Relative dates resolve from the meeting date above.
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={draft.analyzingAi || draft.extracting}
                    onClick={draft.runAiExtraction}
                    className="inline-flex items-center gap-1.5 rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                  >
                    <Wand2 className="h-3.5 w-3.5 text-slate-500" />
                    {draft.analyzingAi ? 'Analyzing...' : 'Analyze with AI'}
                  </button>
                  <button
                    type="button"
                    disabled={draft.extracting || draft.analyzingAi}
                    onClick={draft.runExtraction}
                    className="inline-flex items-center gap-1.5 rounded bg-[#1E3A5F] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#162C49] disabled:opacity-60"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {draft.extracting ? 'Extracting...' : 'Extract Action Items'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-md border border-slate-200 bg-white p-4 lg:col-span-2">
            <h2 className="text-[13px] font-semibold text-slate-900">
              Member Workspace View
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              You are signed in as a team member. You can review your assigned tasks, inspect deadlines, and update task progress below. Only workspace administrators can create meetings or extract new tasks.
            </p>
          </div>
        )}

        {/* Recent Meetings Panel */}
        <div className="flex flex-col rounded-md border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <h2 className="text-[13px] font-semibold text-slate-900">
              Recent Meetings
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('meetings')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#1E3A5F] hover:text-[#162C49]"
            >
              View all
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          {recentMeetings.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center py-6 text-center">
              <FileText className="h-5 w-5 text-slate-300" />
              <p className="mt-2 text-xs font-medium text-slate-700">
                No meetings saved yet
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Extract and confirm notes to archive meetings here.
              </p>
            </div>
          ) : (
            <ul className="mt-2 divide-y divide-slate-100">
              {recentMeetings.map((mtg) => {
                const linkedTasks = tasks.filter((t) => t.meetingId === mtg.id)
                const doneCount = linkedTasks.filter(
                  (t) => t.status === 'Completed'
                ).length

                return (
                  <li key={mtg.id} className="py-2 first:pt-0 last:pb-0">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectMeeting?.(mtg.id)
                        onNavigate('meetings')
                      }}
                      className="group w-full text-left"
                    >
                      <p className="truncate text-[13px] font-medium text-slate-800 group-hover:text-[#1E3A5F]">
                        {mtg.title}
                      </p>
                      <div className="mt-0.5 flex items-center justify-between text-[11px] text-slate-500">
                        <span className="tabular-nums inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3 text-slate-400" />
                          {formatDisplayDate(mtg.meetingDate)}
                        </span>
                        <span className="tabular-nums">
                          {doneCount}/{linkedTasks.length} completed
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

      {/* Action Items Table Section */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-[13px] font-semibold text-slate-900">
              {isAdmin ? 'Action Items' : 'My Assigned Action Items'}
            </h2>
            <div className="flex flex-wrap items-center gap-1">
              {STATUS_FILTERS.map((filter) => {
                const active = statusFilter === filter
                return (
                  <button
                    key={filter}
                    type="button"
                    onClick={() => setStatusFilter(filter)}
                    className={`rounded px-2 py-1 text-xs font-medium transition-colors ${
                      active
                        ? 'bg-[#1E3A5F] text-white'
                        : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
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
            className="inline-flex items-center gap-1 text-xs font-medium text-[#1E3A5F] hover:text-[#162C49]"
          >
            Open full table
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
