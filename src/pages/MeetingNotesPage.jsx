import { useEffect, useState } from 'react'
import {
  Calendar,
  Copy,
  Download,
  FileText,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { ExtractionReviewPanel } from '../components/ExtractionReviewPanel'
import { StatusSelect } from '../components/StatusBadge'
import { useApp } from '../context/AppContext'
import { STRUCTURED_NOTES_TEMPLATE } from '../data/sampleData'
import { useExtractionDraft } from '../hooks/useExtractionDraft'
import { formatDisplayDate, isTaskOverdue } from '../utils/dateUtils'

export function MeetingNotesPage({ selectedMeetingId, onSelectMeeting }) {
  const {
    meetings,
    tasks,
    teamMembers,
    isAdmin,
    notify,
    updateTask,
    deleteMeeting,
  } = useApp()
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
        {isAdmin && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleCopyTemplate}
              className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Copy className="h-3.5 w-3.5 text-slate-400" />
              Copy Template
            </button>
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5 text-slate-400" />
              Download .txt
            </button>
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
        )}
      </div>

      {/* Meeting Notes Input Panel (Admin only) */}
      {isAdmin && (
        <div className="rounded-md border border-slate-200 bg-white p-4">
          <div className="space-y-3">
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
                  Supports Task/Owner/Deadline blocks, Name | Task | Date, and bullet/sentence formats
                </span>
              </div>
              <textarea
                rows={6}
                value={draft.notes}
                onChange={(e) => draft.setNotes(e.target.value)}
                placeholder={`Task: Complete dashboard\nOwner: Ansh\nDeadline: 2026-12-22\n\nAnsh | Complete dashboard | 2026-12-22\n\n- Backend Developer will integrate the API by December 24.\n- QA Engineer will test the application by Friday.`}
                className="w-full rounded border border-slate-200 px-2.5 py-2 text-[13px] text-slate-900 placeholder:text-slate-400 focus:border-[#1E3A5F] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
              <p className="text-[11px] text-slate-500">
                Rule-based extraction runs locally on the server with zero AI API calls; use Analyze with AI for complex unstructured discussions.
              </p>
              <div className="flex flex-wrap items-center gap-2">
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
      )}

      {/* Editable Extraction Review */}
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
              {isAdmin
                ? 'Load the sample meeting or paste your own notes above to archive a meeting.'
                : 'Meetings created by your workspace administrator will appear here.'}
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
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => setMeetingToDelete(activeMeeting)}
                      className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  )}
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
        onConfirm={async () => {
          await deleteMeeting(meetingToDelete.id, false)
          setMeetingToDelete(null)
        }}
        onCancel={() => setMeetingToDelete(null)}
      />
    </div>
  )
}
