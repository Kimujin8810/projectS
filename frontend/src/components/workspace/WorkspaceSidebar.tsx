// ワークスペースのコンポーネント
import type { OperationDefinition } from '../../types/operation.types'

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
      {/* ワークスペース情報 */}
      <section className="sidebar-section">
        <h2>ワークスペース情報</h2>

        <label className="sidebar-field">
          ワークスペース名

          <input
            type="text"
            value={title}
            onChange={(event) => onTitleChange(event.target.value)}
            placeholder="ワークスペース名を入力"
            required
          />
        </label>

        <label className="sidebar-field">
          説明・メモ

          <textarea
            value={description}
            onChange={(event) => onDescriptionChange(event.target.value)}
            placeholder="画像処理の目的や作業内容を記述してください"
          />
        </label>
      </section>

      {/* 画像入力 */}
      <section className="sidebar-section">
        <h2>画像入力</h2>

        <button
          type="button"
          className="sidebar-node-button"
          disabled={isRunning}
          onClick={onAddImageNode}
        >
          ＋ 画像入力
        </button>
      </section>

      {/* 画像処理一覧 */}
      <section className="sidebar-section">
        <h2>画像処理一覧</h2>

        {operations.map((operation) => (
          <button
            key={operation.type}
            type="button"
            className="sidebar-node-button"
            disabled={isRunning}
            onClick={() => onAddProcessNode(operation)}
          >
            ＋ {operation.label}
          </button>
        ))}
      </section>
    </aside>
  )
}