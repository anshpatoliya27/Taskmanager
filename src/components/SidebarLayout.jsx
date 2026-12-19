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
import { AvatarInitials } from './StatusBadge'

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
        <div className="flex h-14 items-center justify-between px-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#1E3A5F] text-xs font-semibold tracking-tight text-white">
              MF
            </div>
            <div className="min-w-0">
              <p className="text-[13px] font-semibold tracking-tight text-slate-900">
                MeetFlow
              </p>
              <p className="truncate text-[11px] text-slate-400">
                {mode === 'api' && session
                  ? session.workspace.name
                  : 'Action Tracker'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Workspace Navigation */}
        <div className="px-3 pt-2">
          <nav className="space-y-1" aria-label="Primary Navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon
              const active = activePage === item.id
              const count = badgeCounts[item.id]

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-[13px] font-medium transition-colors ${
                    active
                      ? 'bg-[#EFF3F8] text-[#1E3A5F]'
                      : 'text-slate-600 hover:bg-slate-100/70 hover:text-slate-900'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon
                      className={`h-4 w-4 ${
                        active ? 'text-[#1E3A5F]' : 'text-slate-400'
                      }`}
                    />
                    {item.label}
                  </span>
                  {typeof count === 'number' && count > 0 && (
                    <span
                      className={`tabular-nums rounded-md px-1.5 py-0.5 text-[11px] font-medium leading-none ${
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

      {/* Clean Footer */}
      <div className="space-y-2 border-t border-slate-100 p-3">
        {mode === 'api' && session ? (
          <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-50/80 px-2.5 py-2">
            <div className="flex min-w-0 items-center gap-2">
              <AvatarInitials name={session.membership.name} />
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-slate-800">
                  {session.membership.name}
                </p>
                <p className="text-[10px] text-slate-500">
                  {isAdmin ? 'Admin' : 'Member'} ·{' '}
                  {backendInfo?.database === 'postgresql' ? 'Neon DB' : 'API'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={logout}
              className="rounded-md p-1.5 text-slate-400 hover:bg-white hover:text-slate-700"
              aria-label="Sign Out"
              title="Sign Out"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <div className="space-y-1.5">
            {apiBase && (
              <button
                type="button"
                onClick={connectToApiMode}
                className="flex w-full items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-[#1E3A5F] hover:bg-slate-50"
              >
                <Server className="h-3.5 w-3.5" />
                Connect Backend API
              </button>
            )}
            <button
              type="button"
              onClick={handleLoadDemoClick}
              className="flex w-full items-center gap-2 rounded-lg border border-slate-200/90 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Database className="h-3.5 w-3.5 text-[#1E3A5F]" />
              Load Demo Data
            </button>
            {hasData && (
              <button
                type="button"
                onClick={() => setConfirmResetOpen(true)}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Workspace
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] text-slate-900">
      <aside className="hidden w-60 shrink-0 border-r border-slate-200/80 bg-white lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/30"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-64 border-r border-slate-200 bg-white">
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-13 items-center justify-between border-b border-slate-200/80 bg-white px-4 lg:hidden">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2">
              <div className="flex h-6 w-6 items-center justify-center rounded-md bg-[#1E3A5F] text-[10px] font-semibold text-white">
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

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-7">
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
