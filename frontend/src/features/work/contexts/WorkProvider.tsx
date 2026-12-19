// WorkController・文書管理・ノード操作のContextを提供する。
import type { ReactNode } from 'react'
import { WorkspaceDocumentContext } from '@/shared/contexts/WorkspaceDocumentContext'
import type { LessonLoader, WorkspaceScope } from '@/shared/types/workspace.types'
import { WorkspaceContext } from './WorkspaceContext'
import { WorkControllerContext } from './WorkControllerContext'
import { useWorkController } from '../hooks/useWorkController'

type Props = {
  children: ReactNode
  loadLesson: LessonLoader
  scope?: WorkspaceScope
}

// 領域ごとに独立した Controller を保持する。
export default function WorkProvider({ children, loadLesson, scope = 'work' }: Props) {
  const work = useWorkController(loadLesson, scope)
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
