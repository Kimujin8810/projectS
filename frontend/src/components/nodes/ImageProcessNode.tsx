import {
  Handle,
  Position,
} from '@xyflow/react'

import type { NodeProps } from '@xyflow/react'

import type {
  ImageProcessNodeType,
} from '../../types/node.types'

export default function ImageProcessNode({
  data,
}: NodeProps<ImageProcessNodeType>) {

  return (
    <div className="image-node">

      {/* 入力端子 */}
      <Handle
        type="target"
        position={Position.Left}
        id="image-input"
      />

      {/* タイトル */}
      <div className="node-header">
        {data.label}
      </div>

      {/* ノード内部 */}
      <div className="node-content nodrag">

        <p>処理方法：{data.processName}</p>

        <div className="image-preview">

          {data.imageBase64 ? (
            <img
              src={data.imageBase64}
              alt="処理結果"
              draggable={false}
            />
          ) : (
            <p>画像処理待ち</p>
          )}

        </div>

      </div>

      {/* 出力端子 */}
      <Handle
        type="source"
        position={Position.Right}
        id="image-output"
      />

    </div>
  )
}