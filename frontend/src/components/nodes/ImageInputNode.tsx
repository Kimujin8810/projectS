// 外部機能の読み込み
import type { ChangeEvent } from 'react'

import {
  Handle,
  Position,
  useReactFlow,
} from '@xyflow/react'

import type { NodeProps } from '@xyflow/react'

import type {
  ImageInputNodeType,
} from '../../types/node.types'

// コンポーネントの定義
export default function ImageInputNode({
  id, // ノードの名称
  data, // 画像データ
}: NodeProps<ImageInputNodeType>) {
 // React Flowのデータ更新機能
  const { updateNodeData } =
    useReactFlow<ImageInputNodeType>()

  // 画像ファイルの読み込み
  // 画像ファイルの取得
  const handleImageChange = (
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0]

    if (!file) return
    // Readerの作成
    const reader = new FileReader()
    // 読み込み完了時の処理
    reader.onload = () => {
      if (typeof reader.result !== 'string') return

      updateNodeData(id, {
        imageBase64: reader.result,
      })
    }
    // ファイル読み込み開始
    reader.readAsDataURL(file)
  }

  return (
    <div className="image-node">

      {/* ノードのタイトル */}
      <div className="node-header">
        {data.label}
      </div>

      {/* ノードの内部 */}
      <div className="node-content nodrag">

        <label>
          ファイルの選択

          <input
            type="file"
            accept="image/*"
            onChange={handleImageChange}
          />
        </label>

        {/* 画像プレビュー */}
        <div className="image-preview">
          {data.imageBase64 ? (
            <img
              src={data.imageBase64}
              alt="選択画像"
              draggable={false}
            />
          ) : (
            <p>画像未選択</p>
          )}
        </div>

      </div>

      {/* 画像データの出力端子 */}
      <Handle
        type="source"
        position={Position.Right}
        id="image-output"
      />

    </div>
  )
}