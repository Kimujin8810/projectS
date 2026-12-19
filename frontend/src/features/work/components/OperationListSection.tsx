// 画像処理一覧の管理
import { useId, useState, type ReactNode } from 'react'
import { BsPlus } from 'react-icons/bs'
import { FaListUl } from 'react-icons/fa'

import type { OperationDefinition } from '@/shared/types/operation.types'
import '@/features/work/styles/operation-list-section.css'

type OperationListSectionProps = {
  children?: ReactNode
  operations: OperationDefinition[]
  isRunning: boolean
  onAddProcessNode: (operation: OperationDefinition) => void
}

// 画像入力と画像処理の追加ボタンを表示し、検索と折りたたみを管理する。
export default function OperationListSection({
  children,
  operations,
  isRunning,
  onAddProcessNode,
}: OperationListSectionProps) {
  const [isExpanded, setIsExpanded] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const sectionId = useId()
  const searchId = useId()

  const normalizedQuery = searchQuery.trim().toLowerCase()
  const filteredOperations = operations.filter(
    (operation) =>
      operation.label.toLowerCase().includes(normalizedQuery) ||
      operation.type.toLowerCase().includes(normalizedQuery)
  )

  return (
    <section className="sidebar-section operation-list-section">
      <h2>
        <button
          type="button"
          className="sidebar-section-toggle"
          aria-expanded={isExpanded}
          aria-controls={sectionId}
          onClick={() => setIsExpanded((previous) => !previous)}
        >
          <span className="operation-list-heading">
            <FaListUl /> 画像処理一覧
          </span>
          <span aria-hidden="true">{isExpanded ? '▲' : '▼'}</span>
        </button>
      </h2>
      <div
        id={sectionId}
        className="sidebar-section-content"
        hidden={!isExpanded}
      >
        <input
          id={searchId}
          type="search"
          className="sidebar-search"
          placeholder="画像処理を検索..."
          aria-label="画像処理を検索"
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.target.value)}
        />
        <div
          className="operation-list-scroll"
          role="region"
          aria-label="画像処理一覧"
          tabIndex={0}
        >
          {/* 画像入力は検索結果にかかわらず表示する */}
          {children}
          {filteredOperations.map((operation) => (
            <button
              key={operation.type}
              type="button"
              className="sidebar-node-button sidebar-add-operation-button"
              disabled={isRunning}
              onClick={() => onAddProcessNode(operation)}
            >
              <BsPlus className="sidebar-node-button-icon" aria-hidden="true" />
              <span className="sidebar-node-button-label">{operation.label}</span>
            </button>
          ))}
          {filteredOperations.length === 0 && (
            <p className="sidebar-no-results">
              該当する画像処理がありません。
            </p>
          )}
        </div>
      </div>
    </section>
  )
}
