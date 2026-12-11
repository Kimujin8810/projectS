import type { Node } from '@xyflow/react'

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
}

// 画像処理ノード
export type ImageProcessNodeType = Node<
  ImageProcessNodeData,
  'imageProcess'
>

// アプリケーションで使用する全ノード
export type AppNode =
  | ImageInputNodeType
  | ImageProcessNodeType