import { useMemo, useState } from 'react'
import { AlertCircle, Plus, Search, X } from 'lucide-react'
import { ActionItemsTable } from '../components/ActionItemsTable'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { TaskModal } from '../components/TaskModal'
import { useApp } from '../context/AppContext'
import { VALID_STATUSES } from '../services/storageService'
import { isTaskOverdue } from '../utils/dateUtils'

export function ActionItemsPage() {
  const {
    tasks,
    teamMembers,
    meetings,
    isAdmin,
    addTask,
    updateTask,
    deleteTask,
  } = useApp()

  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [ownerFilter, setOwnerFilter] = useState('All')
  const [overdueOnly, setOverdueOnly] = useState(false)

  const [modalOpen, setModalOpen] = useState(false)
  const [editingTask, setEditingTask] = useState(null)
  const [taskToDelete, setTaskToDelete] = useState(null)

  const memberById = useMemo(
    () => new Map(teamMembers.map((m) => [m.id, m])),
    [teamMembers]
  )
  const meetingById = useMemo(
    () => new Map(meetings.map((m) => [m.id, m])),
    [meetings]
  )

  const overdueCount = useMemo(
    () => tasks.filter((t) => isTaskOverdue(t)).length,
    [tasks]
  )

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return tasks.filter((task) => {
      if (statusFilter !== 'All' && task.status !== statusFilter) return false
      if (ownerFilter === 'Unassigned' && task.ownerId) return false
      if (
        ownerFilter !== 'All' &&
        ownerFilter !== 'Unassigned' &&
        task.ownerId !== ownerFilter
      ) {
        return false
      }
      if (overdueOnly && !isTaskOverdue(task)) return false

      if (q) {
        const owner = task.ownerId ? memberById.get(task.ownerId) : null
        const meeting = task.meetingId ? meetingById.get(task.meetingId) : null
        const haystack = [
          task.title,
          task.description,
          owner?.name || 'Unassigned',
          owner?.role || '',
          meeting?.title || 'Manual Task',
        ]
          .join(' ')
          .toLowerCase()
        if (!haystack.includes(q)) return false
      }

      return true
    })
  }, [
    tasks,
    searchQuery,
    statusFilter,
    ownerFilter,
    overdueOnly,
    memberById,
    meetingById,
  ])

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    statusFilter !== 'All' ||
    ownerFilter !== 'All' ||
    overdueOnly

  const clearFilters = () => {
    setSearchQuery('')
    setStatusFilter('All')
    setOwnerFilter('All')
    setOverdueOnly(false)
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            {isAdmin ? 'Action Items' : 'My Action Items'}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            {isAdmin
              ? 'Search, filter, and manage tasks across all meetings.'
              : 'Track your assigned deadlines and update task progress.'}
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={() => {
              setEditingTask(null)
              setModalOpen(true)
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A5F] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#162C49]"
          >
            <Plus className="h-3.5 w-3.5" />
            New Action Item
          </button>
        )}
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200/80 bg-white p-3">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search tasks, owners, roles, or meetings..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50/50 py-1.5 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#1E3A5F] focus:bg-white focus:outline-none"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by status"
          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-[#1E3A5F] focus:outline-none"
        >
          <option value="All">All Statuses</option>
          {VALID_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        {isAdmin && (
          <select
            value={ownerFilter}
            onChange={(e) => setOwnerFilter(e.target.value)}
            aria-label="Filter by owner"
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-[#1E3A5F] focus:outline-none"
          >
            <option value="All">All Owners</option>
            <option value="Unassigned">Unassigned</option>
            {teamMembers.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} {m.role ? `(${m.role})` : ''}
              </option>
            ))}
          </select>
        )}

        <button
          type="button"
          onClick={() => setOverdueOnly((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
            overdueOnly
              ? 'border-rose-300 bg-rose-50 text-rose-700'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          <AlertCircle className="h-3.5 w-3.5" />
          Overdue {overdueCount > 0 ? `(${overdueCount})` : ''}
        </button>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs text-slate-500 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-3.5 w-3.5" />
            Clear
          </button>
        )}
      </div>

      <div className="tabular-nums text-xs text-slate-500">
        Showing {filteredTasks.length} of {tasks.length} action item(s)
      </div>

      <ActionItemsTable
        tasks={filteredTasks}
        teamMembers={teamMembers}
        meetings={meetings}
        canEdit={isAdmin}
        onStatusChange={(id, status) => updateTask(id, { status })}
        onEdit={
          isAdmin
            ? (task) => {
                setEditingTask(task)
                setModalOpen(true)
              }
            : undefined
        }
        onDelete={isAdmin ? (task) => setTaskToDelete(task) : undefined}
        emptyTitle={
          hasActiveFilters
            ? 'No tasks match the current filters'
            : 'No action items yet'
        }
        emptyDescription={
          hasActiveFilters
            ? 'Try adjusting or clearing your search and filters.'
            : isAdmin
              ? 'Create a task manually or extract action items from Meeting Notes.'
              : 'No tasks are assigned to your account.'
        }
      />

      <TaskModal
        open={modalOpen}
        task={editingTask}
        teamMembers={teamMembers}
        meetings={meetings}
        onSave={async (payload) => {
          if (editingTask) {
            await updateTask(editingTask.id, payload)
          } else {
            await addTask(payload)
          }
          setModalOpen(false)
          setEditingTask(null)
        }}
        onClose={() => {
          setModalOpen(false)
          setEditingTask(null)
        }}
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
