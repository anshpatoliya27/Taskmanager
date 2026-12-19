import { CheckCircle2, Info, AlertCircle, X } from 'lucide-react'
import { useApp } from '../context/AppContext'

export function ToastContainer() {
  const { toasts, dismissToast } = useApp()

  if (!toasts.length) return null

  return (
    <div
      className="fixed right-4 bottom-4 z-50 flex max-w-sm flex-col gap-2"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.type === 'error'
            ? AlertCircle
            : toast.type === 'info'
              ? Info
              : CheckCircle2
        const borderColor =
          toast.type === 'error'
            ? 'border-rose-200'
            : toast.type === 'info'
              ? 'border-slate-200'
              : 'border-emerald-200'
        const iconColor =
          toast.type === 'error'
            ? 'text-rose-600'
            : toast.type === 'info'
              ? 'text-[#1E3A5F]'
              : 'text-emerald-600'

        return (
          <div
            key={toast.id}
            className={`flex items-center gap-2 rounded-md border bg-white px-3 py-2 text-xs font-medium text-slate-800 shadow-sm ${borderColor}`}
          >
            <Icon className={`h-3.5 w-3.5 shrink-0 ${iconColor}`} />
            <span className="flex-1">{toast.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              aria-label="Dismiss notification"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
