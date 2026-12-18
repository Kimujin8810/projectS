import { useState } from 'react'
import { WorkProvider, WorkSidebar, WorkCanvas } from '@/features/work'
import { LearningProvider, LearningNavigation, LearningCatalog, loadLesson } from '@/features/learning'
import { useDocument } from '@/shared/contexts/WorkspaceDocumentContext'
import WorkspaceBlocker from '@/shared/components/workspace/WorkspaceManager/WorkspaceBlocker'
import WorkspaceSidebar from '@/shared/components/workspace/WorkspaceSidebar'
import type { WorkspaceMode } from '@/shared/types/workspace.types'
import '@/shared/styles/base.css'
import '@/shared/styles/workspace-layout.css'
import '@/shared/styles/workspace-theme.css'

// 共通の画面。作業・学習の内部状態や UI には関与しない。
function WorkspaceScreen() {
  const [mode, setMode] = useState<WorkspaceMode>('work')
  const document = useDocument()

  return (
    <>
      <WorkspaceBlocker document={document} />
      <div className="workspace-layout" inert={!document.ready || document.busy}>
        <WorkspaceSidebar mode={mode} onModeChange={setMode}>
          {mode === 'work' ? <WorkSidebar /> : <LearningNavigation />}
        </WorkspaceSidebar>
        {mode === 'work' ? <WorkCanvas /> : <LearningCatalog />}
      </div>
    </>
  )
}

export default function WorkspacePage() {
  return (
    <WorkProvider loadLesson={loadLesson}>
      <LearningProvider>
        <WorkspaceScreen />
      </LearningProvider>
    </WorkProvider>
  )
}
