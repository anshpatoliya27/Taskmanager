import { VALID_STATUSES } from '../services/storageService'

const STATUS_CONFIG = {
  'To Do': {
    dot: 'bg-slate-400',
    pill: 'border-slate-200 bg-slate-50 text-slate-700',
  },
  'In Progress': {
    dot: 'bg-amber-500',
    pill: 'border-amber-200/80 bg-amber-50/70 text-amber-800',
  },
  Completed: {
    dot: 'bg-emerald-600',
    pill: 'border-emerald-200/80 bg-emerald-50/70 text-emerald-800',
  },
}

export function StatusDot({ status }) {
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG['To Do']
  return <span className={`inline-block h-1.5 w-1.5 shrink-0 rounded-full ${cfg.dot}`} />
}

export function StatusSelect({ value, onChange, ariaLabel = 'Task status' }) {
  const cfg = STATUS_CONFIG[value] || STATUS_CONFIG['To Do']
  return (
    <div
      className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 ${cfg.pill}`}
    >
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${cfg.dot}`} />
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={ariaLabel}
        className="cursor-pointer bg-transparent pr-1 text-xs font-medium text-inherit focus:outline-none"
      >
        {VALID_STATUSES.map((status) => (
          <option key={status} value={status} className="bg-white text-slate-900">
            {status}
          </option>
        ))}
      </select>
    </div>
  )
}

export function OverdueBadge() {
  return (
    <span className="inline-flex items-center rounded border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-rose-700">
      Overdue
    </span>
  )
}
