import type { Edge, Viewport } from '@xyflow/react'
import type { AppNode } from '@/types/node.types'
import type { CreateWorkspaceRequestType, GetWorkspaceResponseType } from '@/types/api.db.types'

// 画面のデータと保存先を分ける。新規・コピーの保存先は null。
export type Target = Pick<GetWorkspaceResponseType, 'id' | 'revision' | 'visibility'>
export type EditorData = {
  title: string
  description: string
  nodes: AppNode[]
  edges: Edge[]
}
export type Restored = EditorData & { viewport: Viewport }
export type Backup = {
  request: CreateWorkspaceRequestType
  target: Target | null
  dirty: boolean
}

export type Editor = EditorData & {
  running: boolean
  replace: (next: EditorData) => void
}
export type Navigation =
  | { type: 'new' }
  | { type: 'open'; id: string; copy: boolean }
  | { type: 'reload' }
