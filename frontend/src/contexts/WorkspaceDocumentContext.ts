import { createContext, useContext } from 'react'
import type { useWorkspaceDocument } from '@/hooks/workspace/useWorkspaceDocument'

// 画像処理中の WorkspaceContext と保存先を分離する。
type Value = ReturnType<typeof useWorkspaceDocument>
export const WorkspaceDocumentContext = createContext<Value | null>(null)

export function useDocument() {
  const value = useContext(WorkspaceDocumentContext)
  if (!value) throw new Error('WorkspaceDocumentContext が未設定です。')
  return value
}
