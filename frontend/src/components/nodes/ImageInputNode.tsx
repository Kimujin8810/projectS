// 入力画面の選択・表示
import { useRef } from 'react'
import type { ChangeEvent } from 'react'
import {
  Handle,
  Position,
} from '@xyflow/react'
import type { NodeProps } from '@xyflow/react'
import type {
  ImageInputNodeType,
} from '../../types/node.types'
import {
  useWorkspace,
} from '../../contexts/WorkspaceContext'

export default function ImageInputNode({
  id,
  data,
}: NodeProps<ImageInputNodeType>) {

  const {
    isRunning,
    setInputImage,
  } = useWorkspace()
  const readerRef = useRef<FileReader | null>(null)

  // 画像ファイルの変更
  const handleImageChange = (
    event: ChangeEvent<HTMLInputElement>
  ) => {

    if (isRunning) return
    const file = event.target.files?.[0]
    if (!file) return

    // 以前の読み込みがあれば中断
    readerRef.current?.abort()

    // 古い画像を消去
    setInputImage(id, '')
    const reader = new FileReader()
    readerRef.current = reader
    reader.onload = () => {
      if (readerRef.current !== reader) return
      if (typeof reader.result !== 'string') return
      setInputImage(id, reader.result)
    }
    reader.readAsDataURL(file)
  }


  return (
    <div className="image-node">
      <div className="node-header">
        {data.label}
      </div>
      <div className="node-content nodrag nopan">
        <label>
          ファイルの選択
          <input
            type="file"
            accept="image/*"
            onChange={handleImageChange}
            disabled={isRunning}
          />
        </label>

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


      <Handle
        type="source"
        position={Position.Right}
        id="image-output"
        isConnectable={!isRunning}
      />
    </div>
  )
}