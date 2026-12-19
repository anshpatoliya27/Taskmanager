import { VALID_STATUSES } from '../services/storageService'

const STATUS_CONFIG = {
  'To Do': {
    dot: 'bg-slate-400',
    pill: 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100/80',
  },
  'In Progress': {
    dot: 'bg-amber-500',
    pill: 'border-amber-200/80 bg-amber-50/80 text-amber-800 hover:bg-amber-100/60',
  },
  Completed: {
    dot: 'bg-emerald-600',
    pill: 'border-emerald-200/80 bg-emerald-50/80 text-emerald-800 hover:bg-emerald-100/60',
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
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 transition-colors ${cfg.pill}`}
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
    <span className="inline-flex items-center rounded-md border border-rose-200/90 bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-rose-700">
      Overdue
    </span>
  )
}

export function AvatarInitials({ name }) {
  const clean = (name || '?').trim()
  const initials = clean
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('')

  return (
    <span
      className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[10px] font-semibold text-slate-700 ring-1 ring-slate-200/80"
      aria-hidden="true"
    >
      {initials || '?'}
    </span>
  )
}
