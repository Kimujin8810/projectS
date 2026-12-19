// ワークスペースの保存・編集情報を画面コンポーネントへ提供するContext
import { createContext, useContext } from 'react'
import type { useWorkspaceDocument } from '@/shared/hooks/workspace/useWorkspaceDocument'

// ノード操作用のWorkspaceContextとは別に、保存先と文書管理の情報を共有する。
type Value = ReturnType<typeof useWorkspaceDocument> & {
  title: string
  description: string
  setTitle: (value: string) => void
  setDescription: (value: string) => void
}
export const WorkspaceDocumentContext = createContext<Value | null>(null)

// ワークスペースの共通文書管理Contextを取得する。
export function useDocument() {
  const value = useContext(WorkspaceDocumentContext)
  if (!value) throw new Error('WorkspaceDocumentContext が未設定です。')
  return value
}
