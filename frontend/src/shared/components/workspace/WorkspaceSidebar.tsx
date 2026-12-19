// サイドバー表示の管理
import type { ReactNode } from 'react'
import { useDocument } from '@/shared/contexts/WorkspaceDocumentContext'
import type { WorkspaceMode } from '@/shared/types/workspace.types'
import Settings from './Settings'
import WorkspaceInfo from './WorkspaceInfo'
import ModeSwitch from './ModeSwitch'
import '@/shared/styles/sidebar-collapse.css'
import '@/shared/styles/sidebar-settings.css'

type Props = {
  mode: WorkspaceMode
  onModeChange: (mode: WorkspaceMode) => void
  children: ReactNode
  workspaceInfo?: ReactNode
}

// 共通の外枠のみ。画像処理一覧・カテゴリ一覧は各機能から受け取る。
export default function WorkspaceSidebar({ mode, onModeChange, children, workspaceInfo }: Props) {
  const document = useDocument()
  return (
    <aside className="workspace-sidebar">
      {workspaceInfo === undefined ? (
        <WorkspaceInfo title={document.title} description={document.description}
          onTitleChange={document.setTitle} onDescriptionChange={document.setDescription} />
      ) : workspaceInfo}
      {children}
      <div className="workspace-sidebar-controls">
        <ModeSwitch mode={mode} onModeChange={onModeChange} />
        <Settings />
      </div>
    </aside>
  )
}
