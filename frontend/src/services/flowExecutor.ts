// 実行順序の決定、画像処理フローの実行
import type { Edge } from '@xyflow/react'

import type {
  AppNode,
  ImageProcessNodeType,
  ImageProcessNodeData,
} from '../types/node.types'

import { ImageProcessRequest } from '../types/api/apiClient'

import type { ImageProcessRequestType } from '../types/api/api.types'

// 1つの画像処理に必要な情報
type ExecutionStep = {
  id: string
  sourceId: string
  processName: string
  arguments: ImageProcessRequestType['arguments']
}

function createArguments(data: ImageProcessNodeData): string[] {
  return Object.entries(data.operation.params).map(([key, param]) => {
    const rawValue = data.paramValues[key]

    // 空欄の確認
    if (rawValue === undefined || rawValue.trim() === '') {
      throw new Error(`${param.label}を入力してください`)
    }
    // 数値へ変換
    const value = Number(rawValue)
    // 整数の確認
    if (!Number.isInteger(value)) {
      throw new Error(`${param.label}は整数で指定してください`)
    }
    // 最小値・最大値の確認
    if (value < param.min || value > param.max) {
      throw new Error(
        `${param.label}は` +
        `${param.min}～${param.max}の範囲で` +
        '指定してください'
      )
    }
    return String(value)
  })
}

// 実行計画を生成する
function createExecutionPlan(nodes: AppNode[], edges: Edge[]) {
  const nodeMap = new Map(
    nodes.map((node) => [node.id, node])
  )

  const processNodes = nodes.filter(
    (node): node is ImageProcessNodeType =>
      node.type === 'imageProcess'
  )

  if (processNodes.length === 0) {
    throw new Error('画像処理ノードが存在しません')
  }

  // 入力画像を保存するMap
  const images = new Map<string, string>()

  for (const node of nodes) {
    if (node.type === 'imageInput') {
      images.set(node.id, node.data.imageBase64)
    }
  }

  // 接続先・接続元の確認
  for (const edge of edges) {
    const source = nodeMap.get(edge.source)
    const target = nodeMap.get(edge.target)

    if (!source || !target) {
      throw new Error('存在しないノードへの接続があります')
    }

    // 接続先・接続元の確認
    for (const edge of edges) {
      const source = nodeMap.get(edge.source)
      const target = nodeMap.get(edge.target)

      if (!source || !target) {
        throw new Error('存在しないノードへの接続があります')
      }

      if (target.type !== 'imageProcess') {
        throw new Error('無効な接続先です')
      }

      // 接続先の入力端子を取得
      const input = target.data.operation.inputs.find(
        (port) => port.id === edge.targetHandle
      )

      // 接続元の出力端子を取得
      const output = source.type === 'imageInput'
        ? (
          edge.sourceHandle === 'image-output'
            ? {
                id: 'image-output',
                dataType: 'image',
              }
            : undefined
        )
        : source.type === 'imageProcess'
          ? source.data.operation.outputs.find(
              (port) => port.id === edge.sourceHandle
            )
          : undefined

      if (!input || !output) {
        throw new Error('無効な入出力端子への接続があります')
      }

      // データ型の確認
      if (input.dataType !== output.dataType) {
        throw new Error('入出力のデータ型が一致していません')
      }
    }
  }

  // 各画像処理ノードの情報を取得
  const pending: ExecutionStep[] = processNodes.map((node) => {
    // 現在のAPIが対応する入出力数を確認
    if (
      node.data.operation.inputs.length !== 1 ||
      node.data.operation.outputs.length !== 1 ||
      !node.data.operation.inputs[0]?.required
    ) {
      throw new Error(
        '現在は必須入力1つ・出力1つの処理に対応しています'
      )
    }

    // 入力接続を取得
    const inputEdges = edges.filter(
      (edge) => edge.target === node.id
    )

    if (inputEdges.length !== 1) {
      throw new Error(
        `${node.data.label}: 入力を1つ接続してください`
      )
    }

    const sourceId = inputEdges[0].source
    const sourceNode = nodeMap.get(sourceId)

    if (
      sourceNode?.type === 'imageInput' &&
      !sourceNode.data.imageBase64
    ) {
      throw new Error('入力画像が選択されていません')
    }

    // JSON定義からパラメータを変換・検証
    const args = createArguments(node.data)

    return {
      id: node.id,
      sourceId,
      processName: node.data.operation.type,
      arguments: args,
    }
  })

  // 実行順序を保存する配列
  const executionOrder: ExecutionStep[] = []

  // 実行順序が確定したノード
  const readyNodes = new Set(images.keys())

  // 接続関係に従って実行順序を決定
  while (pending.length > 0) {
    const index = pending.findIndex(
      (step) => readyNodes.has(step.sourceId)
    )

    // 実行可能なノードが見つからない
    if (index === -1) {
      throw new Error('循環接続、または不正な接続があります')
    }

    const [step] = pending.splice(index, 1)

    executionOrder.push(step)
    readyNodes.add(step.id)
  }

  return {
    executionOrder,
    images,
  }
}

// 一括実行
export async function executeFlow(
  nodes: AppNode[],
  edges: Edge[],
  updateProcessNode: (
    id: string,
    data: Partial<ImageProcessNodeData>
  ) => void
) {
  // 実行計画を生成
  const { executionOrder, images } = createExecutionPlan(nodes, edges)

  // すべての画像処理ノードを待機状態にする
  for (const step of executionOrder) {
    updateProcessNode(step.id, {
      status: 'waiting',
      imageBase64: '',
      error: '',
    })
  }

  let completedCount = 0

  try {
    // 決定した順番で画像処理を実行
    for (const step of executionOrder) {
      updateProcessNode(step.id, {
        status: 'running',
      })

      const inputImage = images.get(step.sourceId)

      try {
        if (!inputImage) {
          throw new Error('入力画像が存在しません')
        }

        // リクエストデータの生成
        const requestData: ImageProcessRequestType = {
          imageBase64: inputImage,
          processName: step.processName,
          arguments: step.arguments,
        }

        // バックエンドへ処理を依頼
        const response = await ImageProcessRequest(requestData)

        const result = response.imageBase64

        if (typeof result !== 'string' || !result) {
          throw new Error('処理結果の画像がありません')
        }

        // Data URL形式に統一
        const resultImage = result.startsWith('data:')
          ? result
          : `data:image/jpeg;base64,${result}`

        // 後続ノード用に結果を保存
        images.set(step.id, resultImage)

        // ノードの表示を更新
        updateProcessNode(step.id, {
          imageBase64: resultImage,
          status: 'success',
          error: '',
        })

        completedCount++
      } catch (error) {
        updateProcessNode(step.id, {
          status: 'error',
          error: error instanceof Error
            ? error.message
            : '画像処理に失敗しました',
        })

        throw error
      }
    }
  } catch (error) {
    // 未実行ノードを初期状態に戻す
    for (const step of executionOrder.slice(completedCount + 1)) {
      updateProcessNode(step.id, {
        status: 'idle',
      })
    }

    throw error
  }
}