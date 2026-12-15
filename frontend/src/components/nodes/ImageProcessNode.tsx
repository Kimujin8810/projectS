// 画像処理ブロックに関する処理
import { useEffect, useState } from 'react'

import {
  Handle,
  Position,
  useUpdateNodeInternals,
} from '@xyflow/react'

import type { NodeProps } from '@xyflow/react'

import type {
  ImageProcessNodeType,
  ProcessStatus,
} from '../../types/node.types'

import { useWorkspace } from '../../contexts/WorkspaceContext'
import ImageDownloadButton from './ImageDownloadButton'

import '../../styles/node-collapse.css'

// 処理状態の表示名
const statusLabels: Record<ProcessStatus, string> = {
  idle: '未実行',
  waiting: '実行待ち',
  running: '処理中...',
  success: '処理完了',
  error: '処理失敗',
}

export default function ImageProcessNode({
  id,
  data,
}: NodeProps<ImageProcessNodeType>) {
  const { isRunning, setParameterValue } = useWorkspace()

  // パラメータ設定欄の展開状態
  const [isExpanded, setIsExpanded] = useState(false)

  // JSONから取得した画像処理定義
  const operation = data.operation

  // パラメータの一覧
  const parameters = Object.entries(operation.params)

  // ノードの内部情報を更新する関数
  const updateNodeInternals = useUpdateNodeInternals()

  // ノードの表示内容が変更された場合に端子位置を更新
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

  // デフォルト値から変更されたパラメータが存在するか
  const hasModifiedParameters = parameters.some(([key, param]) => {
    const currentValue =
      data.paramValues[key] ?? String(param.default)

    return currentValue !== String(param.default)
  })

  // 指定したパラメータをデフォルト値に戻す
  const resetParameter = (key: string) => {
    const param = operation.params[key]

    if (!param) return

    setParameterValue(id, key, String(param.default))
  }

  // すべてのパラメータをデフォルト値に戻す
  const resetAllParameters = () => {
    parameters.forEach(([key, param]) => {
      setParameterValue(id, key, String(param.default))
    })
  }

  return (
    <div
      className={`image-node process-node status-${data.status} ${
        isExpanded ? 'process-node-expanded' : 'process-node-collapsed'
      }`}
    >
      {/* ノード名称 */}
      <div className="node-header">
        {operation.label}
      </div>

      <div className="node-content nodrag nopan">
        {/* 処理状態と設定ボタン */}
        <div className="process-node-summary">
          <div className="process-status">
            {statusLabels[data.status]}
          </div>

          {parameters.length > 0 ? (
            <button
              type="button"
              className="parameter-toggle nodrag nopan"
              aria-expanded={isExpanded}
              aria-controls={`parameters-${id}`}
              onClick={(event) => {
                event.stopPropagation()
                setIsExpanded((previous) => !previous)
              }}
            >
              {hasModifiedParameters && (
                <span className="parameter-modified-indicator">● </span>
              )}

              設定 {isExpanded ? '▲' : '▼'}
            </button>
          ) : (
            <span className="no-parameters">設定なし</span>
          )}
        </div>

        {/* 入力端子 */}
        <div className="node-inputs">
          {operation.inputs.map((input) => (
            <div key={input.id} className="node-port-row">
              <Handle
                id={input.id}
                type="target"
                position={Position.Left}
                isConnectable={!isRunning}
              />

              <span>
                {input.label}
                {input.required && ' *'}
              </span>
            </div>
          ))}
        </div>

        {/* 折りたたみ可能なパラメータ編集領域 */}
        {parameters.length > 0 && (
          <div
            id={`parameters-${id}`}
            className="node-parameters"
            hidden={!isExpanded}
          >
            {parameters.map(([key, param]) => {
              // デフォルト値
              const defaultValue = String(param.default)

              // 現在の設定値
              const currentValue =
                data.paramValues[key] ?? defaultValue

              // 数値型に変換
              const numericValue = Number(currentValue)

              // デフォルト値から変更されているか
              const isModified = currentValue !== defaultValue

              // 入力値が有効か確認
              const isValid =
                currentValue.trim() !== '' &&
                Number.isInteger(numericValue) &&
                numericValue >= param.min &&
                numericValue <= param.max

              // スライダーに表示する値
              const sliderValue = isValid
                ? numericValue
                : param.default

              // パラメータの種類に応じて入力欄を生成
              switch (param.type) {
                case 'integer':
                  return (
                    <div key={key} className="parameter-group">
                      {/* パラメータ名称 */}
                      <label className="parameter-label">
                        <span>
                          {param.label}

                          {isModified && (
                            <span className="parameter-modified">
                              {' '}（変更済み）
                            </span>
                          )}
                        </span>

                        {/* 数値入力欄 */}
                        <input
                          className={`parameter-input nodrag nopan nowheel ${
                            !isValid ? 'parameter-invalid' : ''
                          }`}
                          type="number"
                          min={param.min}
                          max={param.max}
                          step={1}
                          value={currentValue}
                          aria-invalid={!isValid}
                          onChange={(event) => {
                            setParameterValue(id, key, event.target.value)
                          }}
                        />
                      </label>

                      {/* スライダー */}
                      <input
                        className="parameter-slider nodrag nopan nowheel"
                        type="range"
                        aria-label={`${param.label}のスライダー`}
                        min={param.min}
                        max={param.max}
                        step={1}
                        value={sliderValue}
                        onChange={(event) => {
                          setParameterValue(id, key, event.target.value)
                        }}
                      />

                      {/* 最小値・最大値 */}
                      <div className="parameter-range">
                        <span>{param.min}</span>
                        <span>{param.max}</span>
                      </div>

                      {/* 現在値とデフォルト値 */}
                      <div className="parameter-information">
                        <span>現在値：{currentValue || '未入力'}</span>
                        <span>デフォルト値：{param.default}</span>
                      </div>

                      {/* 不正な値の警告 */}
                      {!isValid && (
                        <p className="parameter-error">
                          {param.min}～{param.max}の範囲で
                          整数を入力してください。
                        </p>
                      )}

                      {/* デフォルト値に戻す */}
                      <button
                        type="button"
                        className="parameter-reset nodrag nopan"
                        disabled={!isModified}
                        onClick={() => resetParameter(key)}
                      >
                        デフォルトに戻す
                      </button>
                    </div>
                  )
              }
            })}

            {/* 全パラメータの初期化 */}
            {parameters.length > 1 && (
              <button
                type="button"
                className="parameter-reset-all nodrag nopan"
                disabled={!hasModifiedParameters}
                onClick={resetAllParameters}
              >
                すべてのパラメータを初期化
              </button>
            )}

            {/* 実行中の注意事項 */}
            {isRunning && (
              <p className="parameter-notice">
                パラメータの変更は次回の実行に反映されます。
              </p>
            )}
          </div>
        )}

        {/* エラー表示 */}
        {data.error && (
          <p className="node-error">{data.error}</p>
        )}

        {/* 処理結果 */}
        <div className="image-preview">
          {data.imageBase64 ? (
            <img
              src={data.imageBase64}
              alt={`${operation.label}の処理結果`}
              draggable={false}
              onLoad={() => updateNodeInternals(id)}
            />
          ) : (
            <p>
              {data.status === 'running'
                ? '画像処理中...'
                : '処理結果なし'}
            </p>
          )}
        </div>

        {/* ノード下部の操作領域 */}
        <div className="process-node-footer">
          {/* 処理結果の保存ボタン */}
          <ImageDownloadButton
            imageSource={data.imageBase64}
            fileName={`${operation.type}.png`}
          />

          {/* 出力端子 */}
          <div className="node-outputs">
            {operation.outputs.map((output) => (
              <div
                key={output.id}
                className="node-port-row output-port-row"
              >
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