// 画像処理ノードの入出力端子・処理結果・パラメータ編集・処理状態の表示
import { useEffect, useState } from 'react'
import { Handle, Position, useUpdateNodeInternals } from '@xyflow/react'
import type { NodeProps } from '@xyflow/react'
import { BsSliders } from "react-icons/bs";
import { asModule } from '@/shared/services/modules/workspace'
import { operation as getOperation } from '@/shared/services/modules/definition'
import type { ImageProcessNodeType } from '@/shared/types/node.types'
import { useWorkspace } from '@/features/work/contexts/WorkspaceContext'
import ImageDownloadButton from '@/features/work/components/nodes/ImageDownloadButton'

import '@/features/work/styles/node-collapse.css'
import '@/features/work/styles/node-parameters-compact.css'

// 画像処理ノードの画面とパラメータ操作を構成する。
export default function ImageProcessNode({ id, data }: NodeProps<ImageProcessNodeType>) {
  const { isRunning, setParameterValue } = useWorkspace()
  const [isExpanded, setIsExpanded] = useState(false)
  const [showSteps, setShowSteps] = useState(false)
  const operation = data.operation
  const custom = asModule(operation)
  const parameters = Object.entries(operation.params)
  const updateNodeInternals = useUpdateNodeInternals()

  // 表示内容やパラメータの変化に応じてReact Flowのノード内部情報を更新する。
  useEffect(() => {
    updateNodeInternals(id)
  }, [id, operation, data.imageBase64, data.paramValues, isRunning, isExpanded, showSteps, updateNodeInternals])

  const hasModifiedParameters = parameters.some(([key, param]) => {
    const defaultValue = String(param.default)
    return (data.paramValues[key] ?? defaultValue) !== defaultValue
  })

  // すべてのパラメータを画像処理定義の初期値へ戻す。
  const resetAllParameters = () => {
    for (const [key, param] of parameters) {
      setParameterValue(id, key, String(param.default))
    }
  }

  return (
    <div className={`image-node process-node status-${data.status} ${isExpanded ? 'process-node-expanded' : 'process-node-collapsed'}`}>
      <div className="node-header">{operation.label}</div>

      <div className="node-content nodrag nopan">
        {(custom || parameters.length > 0) && (
          <div className="process-node-summary process-node-settings">
            {custom && (
              <button
                type="button"
                className="parameter-toggle module-steps-toggle nodrag nopan"
                aria-expanded={showSteps}
                aria-controls={`module-steps-${id}`}
                onMouseDown={(event) => event.stopPropagation()}
                onClick={(event) => {
                  event.stopPropagation()
                  setShowSteps((open) => !open)
                }}
              >
                処理一覧 <span aria-hidden="true">{showSteps ? '▲' : '▼'}</span>
              </button>
            )}
            {parameters.length > 0 && (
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
                title='パラメータ設定'
              >
                {hasModifiedParameters && <span className="parameter-modified-indicator" aria-hidden="true">● </span>}
                <BsSliders />
              </button>
            )}
          </div>
        )}

        {/* 保存済みの接続順から処理名だけを表示する。表示操作ではノードのデータを変更しない。 */}
        {custom && (
          <ol id={`module-steps-${id}`} className="module-step-list nowheel" hidden={!showSteps}>
            {custom.snapshot.graph.nodes.map((step) => (
              <li key={step.id}>{getOperation(step.type).label}</li>
            ))}
          </ol>
        )}

        <div className="node-inputs">
          {operation.inputs.map((input) => (
            <div key={input.id} className="node-port-row">
              <Handle id={input.id} type="target" position={Position.Left} isConnectable={!isRunning} />
              <span>入力画像</span>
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
                      className={`parameter-input nodrag nopan nowheel ${isValid ? '' : 'parameter-invalid'}`}
                      type="number"
                      min={param.min}
                      max={param.max}
                      step={step}
                      value={currentValue}
                      aria-invalid={!isValid}
                      onChange={(event) => setParameterValue(id, key, event.target.value)}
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
                      onChange={(event) => setParameterValue(id, key, event.target.value)}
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

        <div className="image-preview">
          {data.imageBase64 ? (
            <img
              src={data.imageBase64}
              alt={`${operation.label}の処理結果`}
              draggable={false}
              onLoad={() => updateNodeInternals(id)}
            />
          ) : (
            <p>処理結果なし</p>
          )}
        </div>

        <div className="process-node-footer">
          <div style={{ pointerEvents: 'auto' }}>
            <ImageDownloadButton imageSource={data.imageBase64} fileName={`${operation.type}.png`} />
          </div>

          <div className="node-outputs">
            {operation.outputs.map((output) => (
              <div key={output.id} className="node-port-row output-port-row">
                <span>出力画像</span>
                <Handle id={output.id} type="source" position={Position.Right} isConnectable={!isRunning} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
