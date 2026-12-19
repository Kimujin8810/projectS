// フロー全体を一括実行する
import type { Edge } from '@xyflow/react'
import {
  CreateRender,
  CreateSession,
  DeleteSession,
  GetRenderFile,
} from '../../../api/v1/sessions/client'
import type {
  CreateRenderRequestType,
  CreateSessionRequestType,
} from '../../../shared/types/api.sessions.types'
import type {
  AppNode,
  ImageProcessNodeData,
  ImageProcessNodeType,
} from '../../../shared/types/node.types'

const PREVIEWS_PER_RENDER = 3

// パラメータの入力値を検証してAPI送信用の数値へ変換する。
function createParams(data: ImageProcessNodeData): Record<string, number> {
  const params: Record<string, number> = {}

  for (const [key, definition] of Object.entries(data.operation.params)) {
    const rawValue = data.paramValues[key]

    if (rawValue === undefined || rawValue.trim() === '') {
      throw new Error(`${definition.label}を入力してください`)
    }

    const value = Number(rawValue)

    if (!Number.isInteger(value)) {
      throw new Error(`${definition.label}は整数で指定してください`)
    }

    if (value < definition.min || value > definition.max) {
      throw new Error(
        `${definition.label}は${definition.min}～${definition.max}の範囲で指定してください`
      )
    }

    params[key] = value
  }

  return params
}

// ノードと接続線を検証し、APIで実行するフローの定義を作る。
function createExecutionPlan(nodes: AppNode[], edges: Edge[]) {
  const nodeById = new Map(nodes.map((node) => [node.id, node]))
  const processNodes = nodes.filter(
    (node): node is ImageProcessNodeType => node.type === 'imageProcess'
  )

  if (processNodes.length === 0) {
    throw new Error('画像処理ノードが存在しません')
  }

  const inputIds = new Set<string>()
  const incomingByNode = new Map<string, Edge>()
  const targetsBySource = new Map<string, string[]>()

  for (const edge of edges) {
    const source = nodeById.get(edge.source)
    const target = nodeById.get(edge.target)

    if (!source || !target) {
      throw new Error('存在しないノードへの接続があります')
    }

    if (target.type !== 'imageProcess') {
      throw new Error('無効な接続先です')
    }

    const input = target.data.operation.inputs.find(
      (port) => port.id === edge.targetHandle
    )

    const sourceDataType = source.type === 'imageInput'
      ? (edge.sourceHandle === 'image-output' ? 'image' : undefined)
      : source.type === 'imageProcess'
        ? source.data.operation.outputs.find(
            (port) => port.id === edge.sourceHandle
          )?.dataType
        : undefined

    if (!input || !sourceDataType) {
      throw new Error('無効な入出力端子への接続があります')
    }

    if (input.dataType !== 'image' || sourceDataType !== 'image') {
      throw new Error('画像型の端子を接続してください')
    }

    if (incomingByNode.has(target.id)) {
      throw new Error(`${target.data.label}: 入力を1つ接続してください`)
    }

    incomingByNode.set(target.id, edge)
    const targets = targetsBySource.get(source.id) ?? []
    targets.push(target.id)
    targetsBySource.set(source.id, targets)

    if (source.type === 'imageInput') {
      inputIds.add(source.id)
    }
  }

  for (const node of processNodes) {
    const { inputs, outputs } = node.data.operation

    if (inputs.length !== 1 || outputs.length !== 1 || !inputs[0]?.required) {
      throw new Error(`${node.data.label}: 必須入力1つ・出力1つの処理に対応しています`)
    }

    if (!incomingByNode.has(node.id)) {
      throw new Error(`${node.data.label}: 入力を1つ接続してください`)
    }
  }

  if (inputIds.size !== 1) {
    throw new Error('処理フローに画像入力ノードを1つ接続してください')
  }

  const [inputId] = inputIds
  const inputNode = nodeById.get(inputId)

  if (inputNode?.type !== 'imageInput' || !inputNode.data.imageBase64) {
    throw new Error('入力画像が選択されていません')
  }

  // 入力画像からすべての処理ノードに到達できることを確認する
  const reached = new Set([inputId])
  const queue = [inputId]

  for (const sourceId of queue) {
    for (const targetId of targetsBySource.get(sourceId) ?? []) {
      if (reached.has(targetId)) continue

      reached.add(targetId)
      queue.push(targetId)
    }
  }

  if (processNodes.some((node) => !reached.has(node.id))) {
    throw new Error('循環接続、または入力画像につながっていない処理があります')
  }

  const outputNode = processNodes
    .filter((node) => !targetsBySource.has(node.id))
    .pop()

  if (!outputNode) {
    throw new Error('最終出力に使うノードが見つかりません')
  }

  const workflowsNodes = processNodes.map((node) => ({
    id: node.id,
    type: node.data.operation.type,
    params: createParams(node.data),
  }))

  const paramsByNode: CreateRenderRequestType['paramsByNode'] =
    Object.fromEntries(
      workflowsNodes
        .filter((node) => Object.keys(node.params).length > 0)
        .map((node) => [node.id, node.params])
    )

  const request: CreateSessionRequestType = {
    workflow: {
      nodes: [
        { id: inputId, type: 'imageInput', params: {} },
        ...workflowsNodes,
      ],
      // TestPageと同じ、1入力・1出力のAPI端子名に変換する
      edges: edges.map((edge) => ({
        from: `${edge.source}.image`,
        to: `${edge.target}.input`,
      })),
      output: {
        source: `${outputNode.id}.image`,
        formatSourceInputId: inputId,
      },
    },
    inputs: {
      [inputId]: { kind: 'upload', field: 'file_a' },
    },
  }

  return {
    request,
    paramsByNode,
    inputImage: inputNode.data.imageBase64,
    processNodeIds: processNodes.map((node) => node.id),
    outputNodeId: outputNode.id,
  }
}

// 現在の入力ノードが保持しているData URLから、送信用のFileを作る
async function createUploadFile(imageSource: string): Promise<File> {
  if (!imageSource.startsWith('data:image/')) {
    throw new Error('入力画像を読み込めませんでした')
  }

  const response = await fetch(imageSource)
  const blob = await response.blob()

  switch (blob.type.toLowerCase()) {
    case 'image/png':
      return new File([blob], 'input.png', { type: 'image/png' })
    case 'image/jpeg':
      return new File([blob], 'input.jpg', { type: 'image/jpeg' })
    case 'image/bmp':
    case 'image/x-ms-bmp':
      return new File([blob], 'input.bmp', { type: 'image/bmp' })
    default:
      throw new Error('PNG・JPEG・BMP形式の画像を選択してください')
  }
}

// 取得した画像を、既存のノード表示とPNG保存ボタンに渡せる形式にする
function readImageForDisplay(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()

    // 処理結果が文字列へ変換できた場合に返し、失敗した場合はエラーにする。
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result)
      } else {
        reject(new Error('処理結果の画像を読み込めませんでした'))
      }
    }

    // 結果画像の読み込み失敗をエラーとして通知する。
    reader.onerror = () => {
      reject(reader.error ?? new Error('処理結果の画像を読み込めませんでした'))
    }

    reader.readAsDataURL(blob)
  })
}

// フローを一括実行して各処理結果を取得し、セッションを後処理する。
export async function executeFlow(
  nodes: AppNode[],
  edges: Edge[],
  updateProcessNode: (
    id: string,
    data: Partial<ImageProcessNodeData>
  ) => void
) {
  const plan = createExecutionPlan(nodes, edges)
  const completedNodes = new Set<string>()
  let sessionId: string | undefined
  let seq = 0

  for (const id of plan.processNodeIds) {
    updateProcessNode(id, { status: 'waiting', imageBase64: '', error: '' })
  }

  // 取得した画像を表示用データに変換して対象ノードの処理状態を更新する。
  async function showResult(id: string, blob: Blob) {
    if (blob.size === 0) {
      throw new Error('処理結果の画像が空です')
    }

    const imageBase64 = await readImageForDisplay(blob)
    updateProcessNode(id, { status: 'success', imageBase64, error: '' })
    completedNodes.add(id)
  }

  try {
    const image = await createUploadFile(plan.inputImage)
    const session = await CreateSession(plan.request, image)
    sessionId = session.sessionId

    for (const id of plan.processNodeIds) {
      updateProcessNode(id, { status: 'running' })
    }

    const previewIds = plan.processNodeIds.filter(
      (id) => id !== plan.outputNodeId
    )

    // TestPageで実際に指定している枚数に合わせ、最大3件ずつ取得する
    for (let index = 0; index < previewIds.length; index += PREVIEWS_PER_RENDER) {
      const previewNodeIds = previewIds.slice(index, index + PREVIEWS_PER_RENDER)
      const render = await CreateRender(sessionId, {
        seq: ++seq,
        mode: 'preview',
        paramsByNode: plan.paramsByNode,
        previewNodeIds,
      })

      for (const id of previewNodeIds) {
        const file = render.files.find(
          (item) => item.kind === 'preview' && item.nodeId === id
        )

        if (!file) {
          throw new Error(`ノード ${id} のプレビュー画像がありません`)
        }

        const blob = await GetRenderFile(sessionId, render.renderId, file.id)
        await showResult(id, blob)
      }
    }

    const render = await CreateRender(sessionId, {
      seq: ++seq,
      mode: 'full',
      paramsByNode: plan.paramsByNode,
      previewNodeIds: [],
    })

    const output = render.files.find((file) => file.kind === 'output')

    if (!output) {
      throw new Error('最終出力画像がレンダー応答に含まれていません')
    }

    const blob = await GetRenderFile(sessionId, render.renderId, output.id)
    await showResult(plan.outputNodeId, blob)
  } catch (cause) {
    const error = cause instanceof Error ? cause.message : '画像処理に失敗しました'

    for (const id of plan.processNodeIds) {
      if (!completedNodes.has(id)) {
        updateProcessNode(id, { status: 'error', error })
      }
    }

    throw cause
  } finally {
    if (sessionId) {
      try {
        await DeleteSession(sessionId)
      } catch (cause) {
        console.warn('実行セッションの削除に失敗しました', cause)
      }
    }
  }
}
