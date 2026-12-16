import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'

import {
  Handle,
  Position,
  useUpdateNodeInternals,
} from '@xyflow/react'
import type { NodeProps } from '@xyflow/react'

import { useWorkspace } from '@/contexts/WorkspaceContext'
import type { ImageInputNodeType } from '@/types/node.types'

export default function ImageInputNode({
  id,
  data,
}: NodeProps<ImageInputNodeType>) {
  const { isRunning, setInputImage } = useWorkspace()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState('')
  const updateNodeInternals = useUpdateNodeInternals()

  useEffect(() => {
    updateNodeInternals(id)
  }, [id, data.imageBase64, error, updateNodeInternals])

  const handleImageChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0]
    if (!file || isRunning) return

    setError('')

    const reader = new FileReader()

    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setInputImage(id, reader.result)
      }
    }

    reader.onerror = () => {
      setError('画像の読み込みに失敗しました')
    }

    reader.readAsDataURL(file)
  }

  return (
    <div className="image-node">
      <div className="node-header">{data.label}</div>

      <div className="node-content nodrag nopan">
        <label>
          ファイルの選択
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="nodrag nopan"
            disabled={isRunning}
            onChange={handleImageChange}
          />
        </label>

        {error && <p className="node-error" role="alert">{error}</p>}

        <div className="image-preview">
          <button
            type="button"
            className="nodrag nopan"
            aria-label={data.imageBase64 ? '入力画像を差し替える' : '入力画像を選択する'}
            disabled={isRunning}
            onClick={(event) => {
              event.stopPropagation()
              fileInputRef.current?.click()
            }}
            style={{
              display: 'grid',
              placeItems: 'center',
              width: '100%',
              height: '100%',
              padding: 0,
              border: 0,
              background: 'transparent',
              color: 'inherit',
              outlineOffset: -3,
              cursor: isRunning ? 'not-allowed' : 'pointer',
            }}
          >
            {data.imageBase64 ? (
              <img
                src={data.imageBase64}
                alt="選択した画像"
                draggable={false}
                onLoad={() => updateNodeInternals(id)}
              />
            ) : (
              <span>クリックして画像を選択</span>
            )}
          </button>
        </div>

        <div className="node-outputs">
          <div className="node-port-row output-port-row">
            <span>画像</span>
            <Handle
              id="image-output"
              type="source"
              position={Position.Right}
              isConnectable={!isRunning}
            />
          </div>
        </div>
      </div>
    </div>
  )
}