import { useState } from 'react'
import { ReactFlowProvider } from '@xyflow/react'
import { WorkProvider, WorkSidebar, WorkCanvas } from '@/features/work'
import { LearningProvider, loadLesson, sampleImages } from '@/features/learning'
import { SampleImagesContext } from '@/shared/contexts/SampleImagesContext'
import { useDocument } from '@/shared/contexts/WorkspaceDocumentContext'
import WorkspaceBlocker from '@/shared/components/workspace/WorkspaceManager/WorkspaceBlocker'
import WorkspaceSidebar from '@/shared/components/workspace/WorkspaceSidebar'
import type { WorkspaceMode } from '@/shared/types/workspace.types'
import LearningWorkspaceScreen from './LearningWorkspaceScreen'
import '@/shared/styles/base.css'
import '@/shared/styles/workspace-layout.css'
import '@/shared/styles/workspace-theme.css'

type ScreenProps = {
  active: boolean
  onModeChange: (mode: WorkspaceMode) => void
}

function WorkspaceScreen({ active, onModeChange }: ScreenProps) {
  const document = useDocument()
  if (!active) return null

  function changeMode(mode: WorkspaceMode) {
    if (mode === 'work') return
    if (document.running) {
      document.setMessage('実行を停止してから学習画面へ切り替えてください。')
      return
    }
    if (!document.busy) onModeChange(mode)
  }

  return (
    <>
      <WorkspaceBlocker document={document} />
      <div className="workspace-layout" inert={!document.ready || document.busy}>
        <WorkspaceSidebar mode="work" onModeChange={changeMode}>
          <WorkSidebar />
        </WorkspaceSidebar>
        <SampleImagesContext.Provider value={sampleImages}>
          <WorkCanvas />
        </SampleImagesContext.Provider>
      </div>
    </>
  )
}

export default function WorkspacePage() {
  // 作業側が URL を正規化する前に、従来の教材リンクを取得する。
  const [initialLessonId] = useState(() => new URLSearchParams(location.search).get('lessonId'))
  const [mode, setMode] = useState<WorkspaceMode>(initialLessonId ? 'learn' : 'work')

  return (
    <LearningProvider>
      <ReactFlowProvider>
        <WorkProvider loadLesson={loadLesson} scope="work">
          <WorkspaceScreen active={mode === 'work'} onModeChange={setMode} />
        </WorkProvider>
      </ReactFlowProvider>
      <ReactFlowProvider>
        <WorkProvider loadLesson={loadLesson} scope="lesson">
          <LearningWorkspaceScreen
            active={mode === 'learn'}
            onModeChange={setMode}
            initialLessonId={initialLessonId}
          />
        </WorkProvider>
      </ReactFlowProvider>
    </LearningProvider>
  )
}