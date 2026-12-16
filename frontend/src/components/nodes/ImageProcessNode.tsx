import { useEffect, useState } from 'react'
import { Handle, Position, useUpdateNodeInternals } from '@xyflow/react'
import type { NodeProps } from '@xyflow/react'

import ImageDownloadButton from '@/components/nodes/ImageDownloadButton'
import { useWorkspace } from '@/contexts/WorkspaceContext'
import type { ImageProcessNodeType, ProcessStatus } from '@/types/node.types'

import '@/styles/node-collapse.css'
import '@/styles/node-parameters-compact.css'

const statusLabels: Record<ProcessStatus, string> = {
  idle: '未実行',
  waiting: '実行待ち',
  running: '処理中…',
  success: '処理完了',
  error: '処理失敗',
}

export default function ImageProcessNode({
  id,
  data,
}: NodeProps<ImageProcessNodeType>) {
  const { isRunning, setParameterValue } = useWorkspace()
  const [isExpanded, setIsExpanded] = useState(false)
  const operation = data.operation
  const parameters = Object.entries(operation.params)
  const updateNodeInternals = useUpdateNodeInternals()

  useEffect(() => {
    updateNodeInternals(id)
  }, [
    id,
    operation,
    data.status,
    data.error,
    data.imageBase64,
    data.paramValues,
    isRunning,
    isExpanded,
    updateNodeInternals,
  ])

  const hasModifiedParameters = parameters.some(([key, param]) => {
    const defaultValue = String(param.default)
    return (data.paramValues[key] ?? defaultValue) !== defaultValue
  })

  const resetAllParameters = () => {
    for (const [key, param] of parameters) {
      setParameterValue(id, key, String(param.default))
    }
  }

  return (
    <div
      className={`image-node process-node status-${data.status} ${
        isExpanded ? 'process-node-expanded' : 'process-node-collapsed'
      }`}
    >
      <div className="node-header">{operation.label}</div>

      <div className="node-content nodrag nopan">
        <div className="process-node-summary">
          <div className="process-status">{statusLabels[data.status]}</div>

          {parameters.length > 0 ? (
            <button
              type="button"
              className="parameter-toggle nodrag nopan"
              style={{ pointerEvents: 'auto' }}
              aria-expanded={isExpanded}
              aria-controls={`parameters-${id}`}
              onClick={(event) => {
                event.stopPropagation()
                setIsExpanded((previous) => !previous)
              }}
            >
              {hasModifiedParameters && (
                <span className="parameter-modified-indicator" aria-hidden="true">
                  ●{' '}
                </span>
              )}
              設定 {isExpanded ? '▲' : '▼'}
            </button>
          ) : (
            <span className="no-parameters">設定なし</span>
          )}
        </div>

        <div className="node-inputs">
          {operation.inputs.map((input) => (
            <div key={input.id} className="node-port-row">
              <Handle
                id={input.id}
                type="target"
                position={Position.Left}
                isConnectable={!isRunning}
              />
              <span>{input.label}{input.required && ' *'}</span>
            </div>
          ))}
        </div>

        {parameters.length > 0 && (
          <div
            id={`parameters-${id}`}
            className="node-parameters compact-node-parameters"
            hidden={!isExpanded}
            style={{ pointerEvents: 'auto' }}
          >
            {parameters.map(([key, param]) => {
              const type = String(param.type)
              if (type !== 'integer' && type !== 'double') return null

              const defaultValue = String(param.default)
              const currentValue = data.paramValues[key] ?? defaultValue
              const numericValue = Number(currentValue)
              const isValid =
                currentValue.trim() !== '' &&
                Number.isFinite(numericValue) &&
                (type !== 'integer' || Number.isInteger(numericValue)) &&
                numericValue >= param.min &&
                numericValue <= param.max

              const configuredStep =
                'step' in param && typeof param.step === 'number' && param.step > 0
                  ? param.step
                  : 0.01
              const step = type === 'integer' ? 1 : configuredStep
              const sliderValue = isValid ? numericValue : param.default

              return (
                <div key={key} className="parameter-group compact-parameter-group">
                  <label className="compact-parameter-label">
                    <span>{param.label}</span>
                    <input
                      className={`parameter-input nodrag nopan nowheel ${
                        isValid ? '' : 'parameter-invalid'
                      }`}
                      type="number"
                      min={param.min}
                      max={param.max}
                      step={step}
                      value={currentValue}
                      aria-invalid={!isValid}
                      onChange={(event) =>
                        setParameterValue(id, key, event.target.value)
                      }
                    />
                  </label>

                  <div className="compact-parameter-range">
                    <span aria-hidden="true">{param.min}</span>
                    <input
                      className="parameter-slider nodrag nopan nowheel"
                      type="range"
                      aria-label={`${param.label}のスライダー`}
                      min={param.min}
                      max={param.max}
                      step={step}
                      value={sliderValue}
                      onChange={(event) =>
                        setParameterValue(id, key, event.target.value)
                      }
                    />
                    <span aria-hidden="true">{param.max}</span>
                  </div>

                  {!isValid && (
                    <p className="parameter-error compact-parameter-error">
                      {param.min}～{param.max}の範囲で
                      {type === 'integer' ? '整数' : '数値'}を入力してください。
                    </p>
                  )}
                </div>
              )
            })}

            <button
              type="button"
              className="parameter-reset-all compact-parameter-reset nodrag nopan"
              disabled={!hasModifiedParameters}
              onClick={resetAllParameters}
            >
              デフォルトに戻す
            </button>

            {isRunning && (
              <p className="parameter-notice compact-parameter-notice">
                設定を変えるとプレビューが更新されます。
              </p>
            )}
          </div>
        )}

        {data.error && <p className="node-error">{data.error}</p>}

        <div className="image-preview">
          {data.imageBase64 ? (
            <img
              src={data.imageBase64}
              alt={`${operation.label}の処理結果`}
              draggable={false}
              onLoad={() => updateNodeInternals(id)}
            />
          ) : (
            <p>{data.status === 'running' ? '画像処理中…' : '処理結果なし'}</p>
          )}
        </div>

        <div className="process-node-footer">
          <div style={{ pointerEvents: 'auto' }}>
            <ImageDownloadButton
              imageSource={data.imageBase64}
              fileName={`${operation.type}.png`}
            />
          </div>

          <div className="node-outputs">
            {operation.outputs.map((output) => (
              <div key={output.id} className="node-port-row output-port-row">
                <span>{output.label}</span>
                <Handle
                  id={output.id}
                  type="source"
                  position={Position.Right}
                  isConnectable={!isRunning}
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}