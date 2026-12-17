// React Flow の状態を複数のコンポーネントで共有するための機能
import { ReactFlowProvider } from '@xyflow/react'

import TestPage from './pages/TestPage'
import WorkspacePage from './pages/WorkspacePage'

function App() {
  const isSessionTestPage =
    new URLSearchParams(window.location.search).get('page') === 'session-test'

  return isSessionTestPage ? (
    <TestPage />
  ) : (
    // WorkspacePage 配下に存在する WorkspaceInfo.tsx からも、現在のノードや接続関係、配置情報を取得可能
    <ReactFlowProvider>
      <WorkspacePage />
    </ReactFlowProvider>
  )
}

export default App