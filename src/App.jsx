import { useState } from 'react'
import { AuthScreen } from './components/AuthScreen'
import { SidebarLayout } from './components/SidebarLayout'
import { ToastContainer } from './components/ToastContainer'
import { AppProvider, useApp } from './context/AppContext'
import { ActionItemsPage } from './pages/ActionItemsPage'
import { MeetingNotesPage } from './pages/MeetingNotesPage'
import { OverviewPage } from './pages/OverviewPage'
import { TeamMembersPage } from './pages/TeamMembersPage'

function MeetFlowShell() {
  const { mode, apiBooting, session } = useApp()
  const [activePage, setActivePage] = useState('overview')
  const [selectedMeetingId, setSelectedMeetingId] = useState(null)

  if (apiBooting) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-xs text-slate-500">
        Connecting to workspace...
      </div>
    )
  }

  if (mode === 'api' && !session) {
    return (
      <>
        <AuthScreen />
        <ToastContainer />
      </>
    )
  }

  return (
    <SidebarLayout activePage={activePage} onNavigate={setActivePage}>
      {activePage === 'overview' && (
        <OverviewPage
          onNavigate={setActivePage}
          onSelectMeeting={(id) => setSelectedMeetingId(id)}
        />
      )}
      {activePage === 'meetings' && (
        <MeetingNotesPage
          selectedMeetingId={selectedMeetingId}
          onSelectMeeting={setSelectedMeetingId}
        />
      )}
      {activePage === 'tasks' && <ActionItemsPage />}
      {activePage === 'team' && <TeamMembersPage />}
      <ToastContainer />
    </SidebarLayout>
  )
}

export default function App() {
  return (
    <AppProvider>
      <MeetFlowShell />
    </AppProvider>
  )
}
