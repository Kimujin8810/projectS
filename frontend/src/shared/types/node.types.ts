// ノードデータと処理状態の型定義
import type { Node } from '@xyflow/react'

import type {
  OperationDefinition,
} from './operation.types'

// ノードの処理状態
export type ProcessStatus =
  | 'idle'
  | 'waiting'
  | 'running'
  | 'success'
  | 'error'

// 画像入力ノードのデータ
export type ImageInputNodeData = {
  label: string
  imageBase64: string
}

// 画像入力ノード
export type ImageInputNodeType = Node<
  ImageInputNodeData,
  'imageInput'
>

// 画像処理ノードのデータ
export type ImageProcessNodeData = {

  label: string
  processName: string
  imageBase64: string
  // 標準処理・自作モジュールの画像処理定義
  operation: OperationDefinition
  // ユーザーが設定したパラメータ
  paramValues: Record<string, string>
  // 処理状態
  status: ProcessStatus
  // エラー情報
  error: string
}

// 画像処理ノード
export type ImageProcessNodeType = Node<
  ImageProcessNodeData,
  'imageProcess'
>

// 全ノードの共通型
export type AppNode =
  | ImageInputNodeType
  | ImageProcessNodeType
