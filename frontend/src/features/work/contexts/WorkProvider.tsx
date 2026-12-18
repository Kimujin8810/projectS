import type { ReactNode } from 'react'
import { WorkspaceDocumentContext } from '@/shared/contexts/WorkspaceDocumentContext'
import type { LessonLoader } from '@/shared/types/workspace.types'
import { WorkspaceContext } from './WorkspaceContext'
import { WorkControllerContext } from './WorkControllerContext'
import { useWorkController } from '../hooks/useWorkController'

// 学習画面に切り替えても Provider を破棄しないため、作業データが残る。
export default function WorkProvider({ children, loadLesson }: { children: ReactNode; loadLesson: LessonLoader }) {
  const work = useWorkController(loadLesson)
  const document = {
    ...work.document,
    title: work.workspaceTitle,
    description: work.workspaceDescription,
    setTitle: work.setWorkspaceTitle,
    setDescription: work.setWorkspaceDescription,
  }
  return (
    <WorkControllerContext.Provider value={work}>
      <WorkspaceDocumentContext.Provider value={document}>
        <WorkspaceContext.Provider value={work.nodeActions}>
          {children}
        </WorkspaceContext.Provider>
      </WorkspaceDocumentContext.Provider>
    </WorkControllerContext.Provider>
  )
}
