import { Pencil, Trash2 } from 'lucide-react'
import { formatDisplayDate, isTaskOverdue } from '../utils/dateUtils'
import { OverdueBadge, StatusSelect } from './StatusBadge'

export function ActionItemsTable({
  tasks,
  teamMembers,
  meetings,
  onStatusChange,
  onEdit,
  onDelete,
  canEdit = true,
  emptyTitle = 'No action items found',
  emptyDescription = 'Extract tasks from meeting notes or add one manually.',
}) {
  const memberById = new Map(teamMembers.map((m) => [m.id, m]))
  const meetingById = new Map(meetings.map((m) => [m.id, m]))

  if (tasks.length === 0) {
    return (
      <div className="rounded-md border border-dashed border-slate-200 bg-white px-6 py-8 text-center">
        <p className="text-[13px] font-medium text-slate-800">{emptyTitle}</p>
        <p className="mt-1 text-xs text-slate-500">{emptyDescription}</p>
      </div>
    )
  }

  const showActions = canEdit && (onEdit || onDelete)

  return (
    <div className="overflow-x-auto rounded-md border border-slate-200 bg-white">
      <table className="w-full min-w-[780px] border-collapse text-left">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-medium uppercase tracking-wider text-slate-500">
            <th className="px-3.5 py-2">Task</th>
            <th className="w-36 px-3 py-2">Owner</th>
            <th className="w-36 px-3 py-2">Role</th>
            <th className="w-44 px-3 py-2">Source Meeting</th>
            <th className="w-44 px-3 py-2">Deadline</th>
            <th className="w-32 px-3 py-2">Status</th>
            {showActions && (
              <th className="w-20 px-3 py-2 text-right">Actions</th>
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-[13px]">
          {tasks.map((task) => {
            const owner = task.ownerId ? memberById.get(task.ownerId) : null
            const meeting = task.meetingId ? meetingById.get(task.meetingId) : null
            const overdue = isTaskOverdue(task)

            return (
              <tr key={task.id} className="hover:bg-slate-50/70">
                <td className="max-w-xs px-3.5 py-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="font-medium text-slate-900">{task.title}</p>
                    {task.extractionMethod === 'llm' && (
                      <span className="rounded border border-slate-200 bg-slate-50 px-1 py-0.5 text-[10px] font-medium text-slate-500">
                        AI
                      </span>
                    )}
                  </div>
                  {task.description && task.description !== task.title && (
                    <p
                      className="mt-0.5 truncate text-xs text-slate-500"
                      title={task.description}
                    >
                      {task.description}
                    </p>
                  )}
                </td>

                <td className="px-3 py-2">
                  {owner ? (
                    <span className="font-medium text-slate-800">{owner.name}</span>
                  ) : (
                    <span className="text-xs text-slate-400">Unassigned</span>
                  )}
                </td>

                <td className="px-3 py-2 text-xs">
                  {owner?.role ? (
                    <span className="inline-flex rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] font-medium text-slate-700">
                      {owner.role}
                    </span>
                  ) : (
                    <span className="text-slate-400">—</span>
                  )}
                </td>

                <td className="max-w-[180px] truncate px-3 py-2 text-xs text-slate-600">
                  {meeting ? meeting.title : 'Manual Task'}
                </td>

                <td className="px-3 py-2 whitespace-nowrap">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`tabular-nums text-xs ${
                        overdue
                          ? 'font-medium text-rose-700'
                          : task.deadline
                            ? 'text-slate-700'
                            : 'text-slate-400'
                      }`}
                    >
                      {formatDisplayDate(task.deadline)}
                    </span>
                    {overdue && <OverdueBadge />}
                  </div>
                </td>

                <td className="px-3 py-2">
                  <StatusSelect
                    value={task.status}
                    onChange={(nextStatus) => onStatusChange(task.id, nextStatus)}
                    ariaLabel={`Status for ${task.title}`}
                  />
                </td>

                {showActions && (
                  <td className="px-3 py-2 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-0.5">
                      {onEdit && (
                        <button
                          type="button"
                          onClick={() => onEdit(task)}
                          className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          aria-label={`Edit ${task.title}`}
                          title="Edit task"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {onDelete && (
                        <button
                          type="button"
                          onClick={() => onDelete(task)}
                          className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          aria-label={`Delete ${task.title}`}
                          title="Delete task"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                )}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
