// ワークスペースのコンポーネント
import { useState, useId } from 'react'

import type { OperationDefinition } from '../../types/operation.types'

import { useTheme } from '../../hooks/useTheme'
import type { ThemeMode } from '../../hooks/useTheme'

import '../../styles/sidebar-collapse.css'
import '../../styles/workspace-theme.css'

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
  // 表示テーマ
  const { themeMode, setThemeMode } = useTheme()

  // 各領域の展開状態
  const [isInputExpanded, setIsInputExpanded] = useState(true)
  const [isOperationsExpanded, setIsOperationsExpanded] = useState(true)

  // 検索文字列
  const [searchQuery, setSearchQuery] = useState('')

  // 各領域の識別子
  const sidebarId = useId()

  // 検索文字列の正規化
  const normalizedQuery = searchQuery.trim().toLowerCase()

  // 検索条件に一致する画像処理を取得
  const filteredOperations = operations.filter((operation) =>
    operation.label.toLowerCase().includes(normalizedQuery) ||
    operation.type.toLowerCase().includes(normalizedQuery)
  )

  return (
    <aside className="workspace-sidebar">
      {/* 表示設定 */}
      <section className="sidebar-section">
        <h2>表示設定</h2>

        <label className="sidebar-field">
          表示テーマ

          <select
            className="theme-select"
            value={themeMode}
            onChange={(event) => {
              setThemeMode(event.target.value as ThemeMode)
            }}
          >
            <option value="light">ホワイト</option>
            <option value="dark">ダーク</option>
            <option value="system">システム</option>
          </select>
        </label>
      </section>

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
          {/* 画像処理の検索窓 */}
          <input
            type="search"
            className="sidebar-search"
            placeholder="画像処理を検索..."
            aria-label="画像処理を検索"
            value={searchQuery}
            onChange={(event) => {
              setSearchQuery(event.target.value)
            }}
          />

          {/* 検索結果の表示 */}
          {filteredOperations.map((operation) => (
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

          {/* 検索結果が存在しない場合 */}
          {filteredOperations.length === 0 && (
            <p className="sidebar-no-results">
              該当する画像処理がありません。
            </p>
          )}
        </div>
      </section>
    </aside>
  )
}