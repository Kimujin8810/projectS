// React FlowのNode型読み込み
import type { Node } from '@xyflow/react'

export type ProcessStatus =
  | 'idle' // 未実行
  | 'waiting' // 実行待ち
  | 'running' // バックエンドでの処理結果を待機中
  | 'success' // 処理成功
  | 'error' // 処理失敗
  
// 画像入力ノードのデータ
export type ImageInputNodeData = {
  label: string // ノードの表示名
  imageBase64: string // 選択した画像のデータ
}

// 画像入力ノード全体の定義
export type ImageInputNodeType = Node<
  ImageInputNodeData,
  'imageInput'
>

// 画像処理ノードのデータ
export type ImageProcessNodeData = {
  label: string // ノードの名称
  processName: string // 実行する画像処理の名前
  imageBase64: string // 処理後の画像データ
}

// 画像処理ノード全体の定義
export type ImageProcessNodeType = Node<
  ImageProcessNodeData,
  'imageProcess'
>

// アプリケーションで使用する全ノード
export type AppNode =
  | ImageInputNodeType
  | ImageProcessNodeType