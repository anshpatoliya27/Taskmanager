import { useState } from 'react'
import { SidebarLayout } from './components/SidebarLayout'
import { ToastContainer } from './components/ToastContainer'
import { AppProvider } from './context/AppContext'
import { ActionItemsPage } from './pages/ActionItemsPage'
import { MeetingNotesPage } from './pages/MeetingNotesPage'
import { OverviewPage } from './pages/OverviewPage'
import { TeamMembersPage } from './pages/TeamMembersPage'

function MeetFlowShell() {
  const [activePage, setActivePage] = useState('overview')
  const [selectedMeetingId, setSelectedMeetingId] = useState(null)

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
