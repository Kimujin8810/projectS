// 画像入力ブロックの表示と入力画像の選択・読み込み
import { useEffect, useRef } from 'react'
import type { ChangeEvent } from 'react'
import { Handle, Position } from '@xyflow/react'
import type { NodeProps } from '@xyflow/react'
import SampleImagePicker from './SampleImagePicker'
import { useWorkspace } from '@/features/work/contexts/WorkspaceContext'
import type { ImageInputNodeType } from '@/shared/types/node.types'

// 画像入力ノードのプレビュー・ファイル選択・サンプル画像選択を表示する。
export default function ImageInputNode({ id, data }: NodeProps<ImageInputNodeType>) {
  const { isRunning, setInputImage } = useWorkspace()
  const inputRef = useRef<HTMLInputElement>(null)
  const readerRef = useRef<FileReader | null>(null)

  // ノードが破棄されたとき、読み込み途中の画像ファイルを中断する。
  useEffect(() => {
    return () => readerRef.current?.abort()
  }, [])

  // 選択された画像ファイルを読み込み、対象ノードの入力画像を更新する。
  const handleImageChange = (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const file = input.files?.[0]
    input.value = ''

    if (!file || isRunning) return

    readerRef.current?.abort()
    const reader = new FileReader()
    readerRef.current = reader
    // 画像の読み込み完了後、Data URLを対象ノードへ反映する。
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setInputImage(id, reader.result)
      }
    }
    reader.readAsDataURL(file)
  }

  return (
    <div className="image-node input-node">
      <div className="node-header">{data.label}</div>
      <div className="node-content nodrag nopan">
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          hidden
          style={{ display: 'none' }}
          disabled={isRunning}
          onClick={(event) => event.stopPropagation()}
          onChange={handleImageChange}
        />
        <button
          type="button"
          className="image-preview nodrag nopan"
          aria-label={data.imageBase64 ? '入力画像を変更' : '入力画像を選択'}
          disabled={isRunning}
          style={{
            padding: 0,
            cursor: isRunning ? 'not-allowed' : 'pointer',
            pointerEvents: 'auto',
          }}
          onClick={(event) => {
            event.stopPropagation()
            inputRef.current?.click()
          }}
        >
          {data.imageBase64 ? (
            <img src={data.imageBase64} alt="入力画像" draggable={false} />
          ) : (
            <span style={{ color: 'var(--muted-color, #64748b)', fontSize: 12 }}>
              ここを押して画像を選択
            </span>
          )}
        </button>

        <SampleImagePicker
          disabled={isRunning}
          hasImage={Boolean(data.imageBase64)}
          onInsert={(image) => {
            readerRef.current?.abort()
            setInputImage(id, image)
          }}
        />

        <div className="node-outputs">
          <div className="node-port-row output-port-row">
            <span>出力画像</span>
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
