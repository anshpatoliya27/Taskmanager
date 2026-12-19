import { useState } from 'react'
import {
  CheckSquare,
  Database,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  RotateCcw,
  Server,
  Users,
  X,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { ConfirmDialog } from './ConfirmDialog'

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'meetings', label: 'Meeting Notes', icon: FileText },
  { id: 'tasks', label: 'Action Items', icon: CheckSquare },
  { id: 'team', label: 'Team Members', icon: Users },
]

export function SidebarLayout({ activePage, onNavigate, children }) {
  const {
    tasks,
    meetings,
    teamMembers,
    mode,
    apiBase,
    backendInfo,
    session,
    isAdmin,
    logout,
    connectToApiMode,
    loadDemoWorkspace,
    clearAllData,
  } = useApp()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [confirmDemoOpen, setConfirmDemoOpen] = useState(false)
  const [confirmResetOpen, setConfirmResetOpen] = useState(false)

  const hasData =
    tasks.length > 0 || meetings.length > 0 || teamMembers.length > 0

  const handleNavClick = (id) => {
    onNavigate(id)
    setMobileMenuOpen(false)
  }

  const handleLoadDemoClick = () => {
    if (hasData) {
      setConfirmDemoOpen(true)
    } else {
      loadDemoWorkspace()
    }
  }

  const badgeCounts = {
    meetings: meetings.length,
    tasks: tasks.filter((t) => t.status !== 'Completed').length,
    team: teamMembers.length,
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white">
      <div>
        {/* Brand Header */}
        <div className="flex h-12 items-center justify-between border-b border-slate-200 px-3.5">
          <div className="flex items-center gap-2">
            <div className="flex h-6 w-6 items-center justify-center rounded bg-[#1E3A5F] text-[11px] font-semibold tracking-tight text-white">
              MF
            </div>
            <span className="text-[13px] font-semibold tracking-tight text-slate-900">
              MeetFlow
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Workspace Info */}
        {mode === 'api' && session && (
          <div className="border-b border-slate-100 px-3.5 py-2.5">
            <p className="truncate text-xs font-semibold text-slate-800">
              {session.workspace.name}
            </p>
            <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
              <span className="truncate">{session.membership.name}</span>
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                  isAdmin
                    ? 'bg-[#EFF3F8] text-[#1E3A5F]'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {isAdmin ? 'Admin' : 'Member'}
              </span>
            </div>
          </div>
        )}

        {/* Workspace Navigation */}
        <div className="px-2.5 pt-3">
          <p className="px-2 pb-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Workspace
          </p>
          <nav className="space-y-0.5" aria-label="Primary Navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon
              const active = activePage === item.id
              const count = badgeCounts[item.id]

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`flex w-full items-center justify-between rounded px-2.5 py-1.5 text-[13px] font-medium transition-colors ${
                    active
                      ? 'bg-[#EFF3F8] text-[#1E3A5F]'
                      : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Icon
                      className={`h-3.5 w-3.5 ${
                        active ? 'text-[#1E3A5F]' : 'text-slate-400'
                      }`}
                    />
                    {item.label}
                  </span>
                  {typeof count === 'number' && count > 0 && (
                    <span
                      className={`tabular-nums rounded px-1.5 py-0.5 text-[11px] font-medium leading-none ${
                        active
                          ? 'bg-[#DCE5F0] text-[#1E3A5F]'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              )
            })}
          </nav>
        </div>
      </div>

      {/* Compact Utility Footer */}
      <div className="space-y-1.5 border-t border-slate-200 p-2.5">
        <div className="flex items-center justify-between px-1 text-[11px] text-slate-500">
          <span className="inline-flex items-center gap-1">
            <Server className="h-3 w-3 text-slate-400" />
            {mode === 'api'
              ? backendInfo?.database === 'postgresql'
                ? 'PostgreSQL API'
                : 'Django API'
              : 'Local Browser Mode'}
          </span>
        </div>

        {mode === 'api' ? (
          <button
            type="button"
            onClick={logout}
            className="flex w-full items-center gap-2 rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <LogOut className="h-3.5 w-3.5 text-slate-500" />
            Sign Out
          </button>
        ) : (
          <>
            {apiBase && (
              <button
                type="button"
                onClick={connectToApiMode}
                className="flex w-full items-center gap-2 rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-[#1E3A5F] hover:bg-slate-50"
              >
                <Server className="h-3.5 w-3.5" />
                Connect Backend API
              </button>
            )}
            <button
              type="button"
              onClick={handleLoadDemoClick}
              className="flex w-full items-center gap-2 rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Database className="h-3.5 w-3.5 text-[#1E3A5F]" />
              Load Demo Data
            </button>
            {hasData && (
              <button
                type="button"
                onClick={() => setConfirmResetOpen(true)}
                className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Workspace
              </button>
            )}
          </>
        )}
      </div>
    </div>
  )

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <aside className="hidden w-56 shrink-0 border-r border-slate-200 bg-white lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/35"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-60 border-r border-slate-200 bg-white">
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-12 items-center justify-between border-b border-slate-200 bg-white px-4 lg:hidden">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded p-1 text-slate-600 hover:bg-slate-100"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2">
              <div className="flex h-5 w-5 items-center justify-center rounded bg-[#1E3A5F] text-[10px] font-semibold text-white">
                MF
              </div>
              <span className="text-sm font-semibold text-slate-900">
                MeetFlow
              </span>
            </div>
          </div>
          <span className="text-xs font-medium text-slate-500">
            {NAV_ITEMS.find((n) => n.id === activePage)?.label}
          </span>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 sm:px-6">
          {children}
        </main>
      </div>

      <ConfirmDialog
        open={confirmDemoOpen}
        title="Load Demo Workspace"
        message="This replaces your current team members, meetings, and tasks with sample data. Continue?"
        confirmLabel="Load Demo Data"
        variant="primary"
        onConfirm={() => {
          loadDemoWorkspace()
          setConfirmDemoOpen(false)
        }}
        onCancel={() => setConfirmDemoOpen(false)}
      />

      <ConfirmDialog
        open={confirmResetOpen}
        title="Reset Workspace"
        message="Clear all saved team members, meetings, and tasks from LocalStorage?"
        confirmLabel="Reset Workspace"
        onConfirm={() => {
          clearAllData()
          setConfirmResetOpen(false)
        }}
        onCancel={() => setConfirmResetOpen(false)}
      />
    </div>
  )
}
