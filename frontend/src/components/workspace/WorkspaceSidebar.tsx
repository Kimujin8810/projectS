// ワークスペースのコンポーネント
import { useState, useId } from 'react'

import type { OperationDefinition } from '../../types/operation.types'

import '../../styles/sidebar-collapse.css'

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
  // 各領域の展開状態
  const [isInputExpanded, setIsInputExpanded] = useState(true)
  const [isOperationsExpanded, setIsOperationsExpanded] = useState(true)

  // 各領域の識別子
  const sidebarId = useId()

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
        <h2>
          <button
            type="button"
            className="sidebar-section-toggle"
            aria-expanded={isInputExpanded}
            aria-controls={`${sidebarId}-input`}
            onClick={() => {
              setIsInputExpanded((previous) => !previous)
            }}
          >
            <span>画像入力</span>
            <span>{isInputExpanded ? '▲' : '▼'}</span>
          </button>
        </h2>

        <div
          id={`${sidebarId}-input`}
          className="sidebar-section-content"
          hidden={!isInputExpanded}
        >
          <button
            type="button"
            className="sidebar-node-button"
            disabled={isRunning}
            onClick={onAddImageNode}
          >
            ＋ 画像入力
          </button>
        </div>
      </section>

      {/* 画像処理一覧 */}
      <section className="sidebar-section">
        <h2>
          <button
            type="button"
            className="sidebar-section-toggle"
            aria-expanded={isOperationsExpanded}
            aria-controls={`${sidebarId}-operations`}
            onClick={() => {
              setIsOperationsExpanded((previous) => !previous)
            }}
          >
            <span>画像処理一覧</span>
            <span>{isOperationsExpanded ? '▲' : '▼'}</span>
          </button>
        </h2>

        <div
          id={`${sidebarId}-operations`}
          className="sidebar-section-content"
          hidden={!isOperationsExpanded}
        >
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
        </div>
      </section>
    </aside>
  )
}