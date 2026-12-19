import { AlertCircle, Check, Plus, Trash2, Users } from 'lucide-react'
import { StatusDot } from './StatusBadge'

export function ExtractionReviewPanel({
  draftItems,
  skippedCount,
  extractionMethod = 'rule_based',
  suggestion,
  teamMembers,
  isConfirmed,
  onUpdateItem,
  onRemoveItem,
  onAddManualDraft,
  onConfirmSave,
  onDiscard,
}) {
  if (!draftItems) return null

  const ambiguousCount = draftItems.filter(
    (item) => item.ownerMatchReason === 'ambiguous_role' && !item.ownerId
  ).length

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/50 px-5 py-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-slate-900">
              Review Extracted Tasks ({draftItems.length})
            </h3>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
              {extractionMethod === 'llm' ? 'AI Fallback' : 'Rule-based'}
            </span>
            {isConfirmed ? (
              <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                <Check className="h-3 w-3" />
                Saved
              </span>
            ) : (
              ambiguousCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                  <Users className="h-3 w-3" />
                  {ambiguousCount} need owner selection
                </span>
              )
            )}
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Verify titles, owners, and deadlines before saving.
            {skippedCount > 0 &&
              ` Ignored ${skippedCount} non-actionable line(s).`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isConfirmed && (
            <button
              type="button"
              onClick={onAddManualDraft}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Row
            </button>
          )}
          <button
            type="button"
            onClick={onDiscard}
            className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
          >
            {isConfirmed ? 'Dismiss' : 'Discard'}
          </button>
          <button
            type="button"
            onClick={onConfirmSave}
            disabled={isConfirmed || draftItems.length === 0}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors ${
              isConfirmed
                ? 'cursor-not-allowed bg-emerald-600 text-white'
                : draftItems.length === 0
                  ? 'cursor-not-allowed bg-slate-200 text-slate-500'
                  : 'bg-[#1E3A5F] text-white hover:bg-[#162C49]'
            }`}
          >
            <Check className="h-3.5 w-3.5" />
            {isConfirmed ? 'Tasks Saved' : 'Confirm & Save Tasks'}
          </button>
        </div>
      </div>

      {suggestion && !isConfirmed && (
        <div className="border-b border-amber-100 bg-amber-50/50 px-5 py-2 text-xs text-amber-900">
          {suggestion}
        </div>
      )}

      {draftItems.length === 0 ? (
        <div className="px-5 py-10 text-center">
          <p className="text-sm font-medium text-slate-800">
            No actionable tasks detected
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Use the structured template, try &ldquo;Analyze with AI&rdquo;, or add a row manually.
          </p>
          {!isConfirmed && (
            <button
              type="button"
              onClick={onAddManualDraft}
              className="mt-3 inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Action Item Manually
            </button>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium uppercase tracking-wider text-slate-400">
                <th className="px-5 py-2.5">Task Description</th>
                <th className="w-56 px-3 py-2.5">Owner</th>
                <th className="w-44 px-3 py-2.5">Deadline</th>
                <th className="w-24 px-3 py-2.5">Status</th>
                <th className="w-12 px-4 py-2.5 text-right">
                  <span className="sr-only">Remove</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[13px]">
              {draftItems.map((item) => {
                const isAmbiguous =
                  item.ownerMatchReason === 'ambiguous_role' && !item.ownerId
                const isRoleSuggested =
                  item.ownerMatchReason === 'unique_role' && item.ownerId

                return (
                  <tr key={item.tempId} className="align-top transition-colors hover:bg-slate-50/50">
                    <td className="px-5 py-2.5">
                      <input
                        type="text"
                        value={item.title}
                        disabled={isConfirmed}
                        onChange={(e) =>
                          onUpdateItem(item.tempId, { title: e.target.value })
                        }
                        placeholder="Task description..."
                        className="w-full rounded-lg border border-slate-200 bg-slate-50/40 px-2.5 py-1.5 text-[13px] text-slate-900 focus:border-[#1E3A5F] focus:bg-white focus:outline-none disabled:bg-slate-50 disabled:text-slate-600"
                      />
                      {(item.mentionedRole ||
                        isRoleSuggested ||
                        isAmbiguous ||
                        (item.mentionedName && !item.ownerId)) && (
                        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px]">
                          {item.mentionedRole && (
                            <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-slate-600">
                              Role: {item.mentionedRole}
                            </span>
                          )}
                          {isRoleSuggested && (
                            <span className="text-[#1E3A5F]">
                              Matched via unique role
                            </span>
                          )}
                          {isAmbiguous && (
                            <span className="inline-flex items-center gap-1 text-amber-700">
                              <Users className="h-3 w-3" />
                              Multiple {item.mentionedRole}s — choose owner
                            </span>
                          )}
                          {item.mentionedName && !item.ownerId && (
                            <span className="inline-flex items-center gap-1 text-slate-500">
                              <AlertCircle className="h-3 w-3" />
                              &ldquo;{item.mentionedName}&rdquo; not in team
                            </span>
                          )}
                        </div>
                      )}
                    </td>

                    <td className="px-3 py-2.5">
                      <select
                        value={item.ownerId || ''}
                        disabled={isConfirmed}
                        onChange={(e) =>
                          onUpdateItem(item.tempId, {
                            ownerId: e.target.value || null,
                          })
                        }
                        className={`w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs focus:border-[#1E3A5F] focus:outline-none disabled:bg-slate-50 ${
                          isAmbiguous
                            ? 'border-amber-300 text-slate-900'
                            : 'border-slate-200 text-slate-800'
                        }`}
                      >
                        <option value="">Unassigned</option>
                        {isAmbiguous && item.ambiguousCandidates?.length > 0 && (
                          <optgroup label={`Matching ${item.mentionedRole}s`}>
                            {item.ambiguousCandidates.map((c) => (
                              <option key={`cand-${c.id}`} value={c.id}>
                                {c.name} ({c.role})
                              </option>
                            ))}
                          </optgroup>
                        )}
                        <optgroup label="Team Members">
                          {teamMembers.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name} {m.role ? `(${m.role})` : ''}
                            </option>
                          ))}
                        </optgroup>
                      </select>
                    </td>

                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-1">
                        <input
                          type="date"
                          value={item.deadline || ''}
                          disabled={isConfirmed}
                          onChange={(e) =>
                            onUpdateItem(item.tempId, {
                              deadline: e.target.value || null,
                            })
                          }
                          className="tabular-nums w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-800 focus:border-[#1E3A5F] focus:outline-none disabled:bg-slate-50"
                        />
                        {item.deadline && !isConfirmed && (
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateItem(item.tempId, { deadline: null })
                            }
                            className="rounded-md px-1.5 py-1 text-[11px] text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                            title="Clear deadline (Not Set)"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                      {!item.deadline && (
                        <span className="mt-1 block text-[11px] text-slate-400">
                          Not Set
                        </span>
                      )}
                    </td>

                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700">
                        <StatusDot status={item.status} />
                        {item.status}
                      </span>
                    </td>

                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        disabled={isConfirmed}
                        onClick={() => onRemoveItem(item.tempId)}
                        className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-40"
                        aria-label="Remove extracted item"
                        title="Remove row"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
