import AuthGate from '@/components/auth/AuthGate'
import TestPage from '@/pages/TestPage'
import WorkspacePage from '@/pages/WorkspacePage'

function App() {
  const isSessionTestPage =
    new URLSearchParams(window.location.search).get('page') === 'session-test'

  return isSessionTestPage ? (
    <TestPage />
  ) : (
    <AuthGate>
      <WorkspacePage />
    </AuthGate>
  )
}

export default App
