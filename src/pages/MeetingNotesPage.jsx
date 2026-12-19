import { useEffect, useState } from 'react'
import { Calendar, FileText, RotateCcw, Save, Sparkles, Trash2 } from 'lucide-react'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { ExtractionReviewPanel } from '../components/ExtractionReviewPanel'
import { StatusSelect } from '../components/StatusBadge'
import { useApp } from '../context/AppContext'
import { useExtractionDraft } from '../hooks/useExtractionDraft'
import { formatDisplayDate, isTaskOverdue } from '../utils/dateUtils'

export function MeetingNotesPage({ selectedMeetingId, onSelectMeeting }) {
  const { meetings, tasks, teamMembers, updateTask, deleteMeeting } = useApp()
  const draft = useExtractionDraft()
  const [meetingToDelete, setMeetingToDelete] = useState(null)

  const activeMeeting =
    meetings.find((m) => m.id === selectedMeetingId) || meetings[0] || null

  useEffect(() => {
    if (selectedMeetingId && !meetings.some((m) => m.id === selectedMeetingId)) {
      onSelectMeeting?.(null)
    }
  }, [selectedMeetingId, meetings, onSelectMeeting])

  const memberById = new Map(teamMembers.map((m) => [m.id, m]))
  const activeMeetingTasks = activeMeeting
    ? tasks.filter((t) => t.meetingId === activeMeeting.id)
    : []

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-slate-900">
            Meeting Notes
          </h1>
          <p className="text-xs text-slate-500">
            Process meeting notes into tasks or inspect previously archived meetings.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={draft.loadSampleMeeting}
            className="inline-flex items-center gap-1.5 rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#1E3A5F]" />
            Load Sample Meeting
          </button>
          {(draft.title || draft.notes) && (
            <button
              type="button"
              onClick={draft.resetForm}
              className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Meeting Notes Input Panel */}
      <div className="rounded-md border border-slate-200 bg-white p-4">
        <div className="space-y-3">
          {draft.validationError && (
            <div className="rounded border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs text-rose-700">
              {draft.validationError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Meeting Title <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={draft.title}
                onChange={(e) => draft.setTitle(e.target.value)}
                placeholder="e.g., Q4 Engineering Sprint Planning"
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
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
              <label className="block text-xs font-medium text-slate-700">
                Meeting Notes <span className="text-rose-600">*</span>
              </label>
              <span className="text-[11px] text-slate-400">
                Supports bullets, numbered lists, Role: Task, and Task | Owner | Deadline
              </span>
            </div>
            <textarea
              rows={6}
              value={draft.notes}
              onChange={(e) => draft.setNotes(e.target.value)}
              placeholder={`Paste structured or semi-structured notes...\n\nExamples:\n- Ansh will complete the dashboard by December 22.\n- Priya needs to test the API by Friday.\n- Assign the landing page design to Rahul by 25 December.\n- Developer: Complete API integration. Deadline: 2026-12-24.\n- Task: Prepare documentation | Owner: Priya | Deadline: 2026-12-25.`}
              className="w-full rounded border border-slate-200 px-2.5 py-2 text-[13px] text-slate-900 placeholder:text-slate-400 focus:border-[#1E3A5F] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
            <p className="text-[11px] text-slate-500">
              Discussion lines without clear actions are filtered automatically.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={draft.saveNotesOnly}
                className="inline-flex items-center gap-1.5 rounded border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Save className="h-3.5 w-3.5" />
                Save Notes Only
              </button>
              <button
                type="button"
                onClick={draft.runExtraction}
                className="inline-flex items-center gap-1.5 rounded bg-[#1E3A5F] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#162C49]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Extract Action Items
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Editable Extraction Review */}
      <ExtractionReviewPanel
        draftItems={draft.draftItems}
        skippedCount={draft.skippedCount}
        teamMembers={teamMembers}
        isConfirmed={draft.isConfirmed}
        onUpdateItem={draft.updateDraftItem}
        onRemoveItem={draft.removeDraftItem}
        onAddManualDraft={draft.addManualDraftItem}
        onConfirmSave={draft.confirmSave}
        onDiscard={draft.discardDraft}
      />

      {/* Previously Processed Meetings */}
      <div className="space-y-2.5">
        <h2 className="text-[13px] font-semibold text-slate-900">
          Processed Meetings ({meetings.length})
        </h2>

        {meetings.length === 0 ? (
          <div className="rounded-md border border-dashed border-slate-200 bg-white px-6 py-8 text-center">
            <FileText className="mx-auto h-5 w-5 text-slate-300" />
            <p className="mt-2 text-[13px] font-medium text-slate-800">
              No saved meetings yet
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Load the sample meeting or paste your own notes above to archive a meeting.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="divide-y divide-slate-100 rounded-md border border-slate-200 bg-white">
              {meetings.map((mtg) => {
                const isActive = activeMeeting?.id === mtg.id
                const count = tasks.filter((t) => t.meetingId === mtg.id).length
                return (
                  <button
                    key={mtg.id}
                    type="button"
                    onClick={() => onSelectMeeting?.(mtg.id)}
                    className={`w-full px-3.5 py-2.5 text-left transition-colors ${
                      isActive ? 'bg-[#EFF3F8]' : 'hover:bg-slate-50'
                    }`}
                  >
                    <p
                      className={`text-[13px] font-medium ${
                        isActive ? 'text-[#1E3A5F]' : 'text-slate-900'
                      }`}
                    >
                      {mtg.title}
                    </p>
                    <div className="mt-0.5 flex items-center justify-between text-[11px] text-slate-500">
                      <span className="tabular-nums inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3 text-slate-400" />
                        {formatDisplayDate(mtg.meetingDate)}
                      </span>
                      <span className="tabular-nums">{count} task(s)</span>
                    </div>
                  </button>
                )
              })}
            </div>

            {activeMeeting && (
              <div className="min-w-0 rounded-md border border-slate-200 bg-white p-4 lg:col-span-2">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-2.5">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      {activeMeeting.title}
                    </h3>
                    <p className="tabular-nums mt-0.5 text-xs text-slate-500">
                      Date: {formatDisplayDate(activeMeeting.meetingDate)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMeetingToDelete(activeMeeting)}
                    className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>

                <div className="mt-3 space-y-3.5">
                  <div>
                    <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Saved Meeting Notes
                    </h4>
                    <pre className="mt-1.5 max-h-52 overflow-y-auto whitespace-pre-wrap rounded border border-slate-200 bg-slate-50/70 p-2.5 font-sans text-xs leading-relaxed text-slate-700">
                      {activeMeeting.notes || 'No notes recorded.'}
                    </pre>
                  </div>

                  <div>
                    <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Linked Action Items ({activeMeetingTasks.length})
                    </h4>
                    {activeMeetingTasks.length === 0 ? (
                      <p className="mt-1.5 text-xs text-slate-500">
                        No action items linked to this meeting.
                      </p>
                    ) : (
                      <div className="mt-1.5 divide-y divide-slate-100 rounded border border-slate-200">
                        {activeMeetingTasks.map((task) => {
                          const owner = task.ownerId
                            ? memberById.get(task.ownerId)
                            : null
                          const overdue = isTaskOverdue(task)
                          return (
                            <div
                              key={task.id}
                              className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
                            >
                              <div className="min-w-0 flex-1">
                                <p className="text-[13px] font-medium text-slate-900">
                                  {task.title}
                                </p>
                                <p className="tabular-nums mt-0.5 text-xs text-slate-500">
                                  {owner ? owner.name : 'Unassigned'} ·{' '}
                                  <span
                                    className={overdue ? 'font-medium text-rose-600' : ''}
                                  >
                                    {formatDisplayDate(task.deadline)}
                                    {overdue ? ' · Overdue' : ''}
                                  </span>
                                </p>
                              </div>
                              <StatusSelect
                                value={task.status}
                                onChange={(status) => updateTask(task.id, { status })}
                              />
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(meetingToDelete)}
        title="Delete Meeting"
        message={`Delete "${meetingToDelete?.title}"? Linked tasks will remain in Action Items as Manual Tasks.`}
        confirmLabel="Delete Meeting"
        onConfirm={() => {
          deleteMeeting(meetingToDelete.id, false)
          setMeetingToDelete(null)
        }}
        onCancel={() => setMeetingToDelete(null)}
      />
    </div>
  )
}
