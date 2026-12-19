// ワークスペースの編集データ・保存先・画面モード・教材操作の共通型定義
import type { Edge, Viewport } from '@xyflow/react'
import type { AppNode } from '@/shared/types/node.types'
import type { CreateWorkspaceRequestType, GetWorkspaceResponseType } from '@/shared/types/api.db.types'

// 画面のデータと保存先を分ける。新規・コピーの保存先は null。
export type Target = Pick<GetWorkspaceResponseType, 'id' | 'revision' | 'visibility'>
export type EditorData = {
  title: string
  description: string
  nodes: AppNode[]
  edges: Edge[]
}
export type Restored = EditorData & { viewport: Viewport }
export type WorkspaceMode = 'work' | 'learn'
// 編集領域ごとの初期化・URL・下書き管理を区別する。
export type WorkspaceScope = 'work' | 'lesson'
// 作業機能と教材機能を結ぶ共通インターフェース。
export type LessonLoader = (id: string) => Promise<Restored>
// 教材の読み込み後、表示前に処理を追加する場合だけ変換を渡す。
export type LessonTransform = (page: Restored) => Restored
export type OpenLesson = (id: string, transform?: LessonTransform) => void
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
  | { type: 'lesson'; id: string; transform?: LessonTransform }
  | { type: 'reload' }
