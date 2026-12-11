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

export default function ImageInputNode({
  id,
  data,
}: NodeProps<ImageInputNodeType>) {

  const { updateNodeData } =
    useReactFlow<ImageInputNodeType>()

  // 画像ファイルの読み込み
  const handleImageChange = (
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0]

    if (!file) return

    const reader = new FileReader()

    reader.onload = () => {
      if (typeof reader.result !== 'string') return

      updateNodeData(id, {
        imageBase64: reader.result,
      })
    }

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