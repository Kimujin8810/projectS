// ワークスペースのコンポーネント
import type { OperationDefinition } from '@/types/operation.types'
import SettingDisplay from './SettingDisplay'
import WorkspaceInfo from './WorkspaceInfo'
import ImageInputSection from './ImageInputSection'
import OperationListSection from './OperationListSection'

import '@/styles/sidebar-collapse.css'
import '@/styles/workspace-theme.css'


type WorkspaceSidebarProps = {
  title: string
  description: string
  operations: OperationDefinition[]
  isRunning: boolean
  onTitleChange: (value: string) => void
  onDescriptionChange: (value: string) => void
  onAddImageNode: () => void
  onAddProcessNode: (operation: OperationDefinition) => void
}

export default function WorkspaceSidebar({
  title,
  description,
  operations,
  isRunning,
  onTitleChange,
  onDescriptionChange,
  onAddImageNode,
  onAddProcessNode,
}: WorkspaceSidebarProps) {
  return (
    <aside className="workspace-sidebar">
      {/* 表示設定 */}
      <SettingDisplay />

      {/* ワークスペース情報 */}
      <WorkspaceInfo
        title={title}
        description={description}
        onTitleChange={onTitleChange}
        onDescriptionChange={onDescriptionChange}
      />

      <ImageInputSection
        isRunning={isRunning}
        onAddImageNode={onAddImageNode}
      />

      <OperationListSection
        operations={operations}
        isRunning={isRunning}
        onAddProcessNode={onAddProcessNode}
      />
    </aside>
  )
}
