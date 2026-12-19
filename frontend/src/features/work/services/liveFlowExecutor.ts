// セッションAPIを用いたリアルタイム画像処理の実行・更新・停止を管理する。
import type { Edge } from '@xyflow/react'
import {
  CreateRender,
  CreateSession,
  DeleteSession,
  GetRenderFile,
} from '@/api/v1/sessions/client'
import type { CreateSessionRequestType } from '@/shared/types/api.sessions.types'
import type { AppNode, ImageProcessNodeData, ImageProcessNodeType } from '@/shared/types/node.types'

const RENDER_INTERVAL_MS = 150
type ParamsByNode = Record<string, Record<string, number>>

type LiveFlowOptions = {
  updateProcessNode: (id: string, data: Partial<ImageProcessNodeData>) => void
  onStatus: (message: string) => void
  onError: (message: string, nodeIds: readonly string[]) => void
}

export type LiveFlowRun = {
  update: (nodes: AppNode[]) => void
  stop: () => Promise<void>
}

class LiveFlowNodeError extends Error {
  readonly nodeIds: readonly string[]

  // エラーメッセージと対象ノードIDを保持するエラーを生成する。
  constructor(message: string, nodeIds: readonly string[]) {
    super(message)
    this.name = 'LiveFlowNodeError'
    this.nodeIds = nodeIds
  }
}

// オブジェクトとして扱える値をレコード型に変換し、それ以外はundefinedを返す。
function asRecord(value: unknown): Record<string, unknown> | undefined {
  if (typeof value !== 'object' || value === null) return undefined
  return value as Record<string, unknown>
}

// 実行時エラーからメッセージと対象ノードIDを取り出す。
export function getLiveFlowError(cause: unknown): {
  message: string
  nodeIds: readonly string[]
} {
  if (cause instanceof LiveFlowNodeError) {
    return { message: cause.message, nodeIds: cause.nodeIds }
  }

  const value = asRecord(cause)
  const error = asRecord(value?.error) ?? value
  const details = asRecord(error?.details)
  const nodeIds: string[] = []
  if (typeof details?.nodeId === 'string') nodeIds.push(details.nodeId)
  if (Array.isArray(details?.nodeIds)) {
    for (const nodeId of details.nodeIds) {
      if (typeof nodeId === 'string') nodeIds.push(nodeId)
    }
  }

  const message = error?.message
  return {
    message: typeof message === 'string' && message ? message : '画像処理に失敗しました',
    nodeIds,
  }
}

// ノードのパラメータを検証し、API送信用の数値に変換する。
function readParams(node: ImageProcessNodeType): Record<string, number> {
  const params: Record<string, number> = {}

  for (const [key, definition] of Object.entries(node.data.operation.params)) {
    const raw = node.data.paramValues[key] ?? String(definition.default)
    const value = Number(raw)

    if (
      raw.trim() === '' ||
      !Number.isFinite(value) ||
      (definition.type === 'integer' && !Number.isInteger(value)) ||
      value < definition.min ||
      value > definition.max
    ) {
      const valueType = definition.type === 'integer' ? '整数' : '数値'
      throw new LiveFlowNodeError(
        `${node.data.label}の${definition.label}は${definition.min}～${definition.max}の${valueType}で指定してください`,
        [node.id]
      )
    }

    params[key] = value
  }

  return params
}

// ノード・接続・入力画像を検証してセッション実行計画を生成する。
function createPlan(nodes: AppNode[], edges: Edge[]) {
  const nodeById = new Map(nodes.map((node) => [node.id, node]))
  const processNodes = nodes.filter(
    (node): node is ImageProcessNodeType => node.type === 'imageProcess'
  )

  if (!processNodes.length) throw new Error('画像処理ノードが存在しません')

  const sourceByTarget = new Map<string, string>()
  const usedSources = new Set<string>()
  const inputIds = new Set<string>()

  for (const edge of edges) {
    const source = nodeById.get(edge.source)
    const target = nodeById.get(edge.target)

    if (!target) {
      throw new Error('存在しないノードへの接続があります')
    }
    if (!source || target.type !== 'imageProcess') {
      throw new LiveFlowNodeError('無効なノードへの接続があります', [target.id])
    }

    const inputPort = target.data.operation.inputs.find(
      (port) => port.id === edge.targetHandle
    )
    const outputType = source.type === 'imageInput'
      ? (edge.sourceHandle === 'image-output' ? 'image' : undefined)
      : source.type === 'imageProcess'
        ? source.data.operation.outputs.find((port) => port.id === edge.sourceHandle)?.dataType
        : undefined

    if (inputPort?.dataType !== 'image') {
      throw new LiveFlowNodeError('画像型の入力端子に接続してください', [target.id])
    }
    if (outputType !== 'image') {
      throw new LiveFlowNodeError('画像型の出力端子から接続してください', [source.id])
    }

    if (sourceByTarget.has(target.id)) {
      throw new LiveFlowNodeError(`${target.data.label}：入力を1つ接続してください`, [target.id])
    }

    sourceByTarget.set(target.id, source.id)
    usedSources.add(source.id)
    if (source.type === 'imageInput') inputIds.add(source.id)
  }

  for (const node of processNodes) {
    const { inputs, outputs } = node.data.operation

    if (inputs.length !== 1 || outputs.length !== 1 || !inputs[0]?.required) {
      throw new LiveFlowNodeError(
        `${node.data.label}：必須入力1つ・出力1つの処理に対応しています`,
        [node.id]
      )
    }

    if (!sourceByTarget.has(node.id)) {
      throw new LiveFlowNodeError(`${node.data.label}：入力を1つ接続してください`, [node.id])
    }
  }

  // 各処理ノードを入力画像までさかのぼり、循環と未接続を検出する。
  const checked = new Set(inputIds)
  for (const node of processNodes) {
    const path = new Set<string>()
    let cursor: string | undefined = node.id

    while (cursor !== undefined && !checked.has(cursor)) {
      if (path.has(cursor)) {
        const ids = Array.from(path)
        throw new LiveFlowNodeError('循環接続があります', ids.slice(ids.indexOf(cursor)))
      }
      path.add(cursor)
      cursor = sourceByTarget.get(cursor)
    }

    if (cursor === undefined) {
      throw new LiveFlowNodeError('入力画像につながっていない処理があります', [node.id])
    }
    for (const id of path) checked.add(id)
  }

  const [inputId] = inputIds
  if (inputIds.size !== 1 || inputId === undefined) {
    throw new Error('ライブプレビューで使用する画像入力を1つ接続してください')
  }

  const input = nodeById.get(inputId)
  if (input?.type !== 'imageInput' || !input.data.imageBase64) {
    throw new LiveFlowNodeError('入力画像が選択されていません', [inputId])
  }

  const output = processNodes.filter((node) => !usedSources.has(node.id)).pop()
  if (!output) throw new Error('最終出力に使うノードが見つかりません')

  const graphNodes = processNodes.map((node) => ({
    id: node.id,
    type: node.data.operation.type,
    params: readParams(node),
  }))
  const request: CreateSessionRequestType = {
    workflow: {
      nodes: [{ id: inputId, type: 'imageInput', params: {} }, ...graphNodes],
      edges: edges.map((edge) => ({
        from: `${edge.source}.image`,
        to: `${edge.target}.input`,
      })),
      output: { source: `${output.id}.image`, formatSourceInputId: inputId },
    },
    inputs: { [inputId]: { kind: 'upload', field: 'file_a' } },
  }

  return {
    request,
    inputId,
    inputImage: input.data.imageBase64,
    nodeIds: graphNodes.map((node) => node.id),
    paramsByNode: Object.fromEntries(
      graphNodes
        .filter((node) => Object.keys(node.params).length)
        .map(({ id, params }) => [id, params] as const)
    ),
  }
}

// 入力画像のData URLをデコードしてアップロード用のFileを作る。
async function createUploadFile(dataUrl: string): Promise<File> {
  const match = /^data:([^;,]+);base64,([A-Za-z0-9+/=]+)$/i.exec(dataUrl)
  if (!match) throw new Error('入力画像を読み込めませんでした')

  const mimeType = (match[1] ?? '').toLowerCase()
  const types: Record<string, { name: string; type: string }> = {
    'image/png': { name: 'input.png', type: 'image/png' },
    'image/jpeg': { name: 'input.jpg', type: 'image/jpeg' },
    'image/bmp': { name: 'input.bmp', type: 'image/bmp' },
    'image/x-ms-bmp': { name: 'input.bmp', type: 'image/bmp' },
  }
  const format = types[mimeType]
  if (!format) throw new Error('PNG・JPEG・BMP形式の画像を選択してください')

  const binary = atob(match[2] ?? '')
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index++) {
    bytes[index] = binary.charCodeAt(index)
  }

  return new File([bytes], format.name, { type: format.type })
}

// 取得したプレビュー画像を表示用のData URLに変換する。
function readPreview(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    // 空でないプレビュー画像が文字列へ変換されたことを確認して返す。
    reader.onload = () => {
      if (typeof reader.result === 'string' && blob.size > 0) {
        resolve(reader.result)
      } else {
        reject(new Error('プレビュー画像を読み込めませんでした'))
      }
    }
    // プレビュー画像の読み込み失敗をエラーとして通知する。
    reader.onerror = () => reject(reader.error ?? new Error('プレビュー画像を読み込めませんでした'))
    reader.readAsDataURL(blob)
  })
}

// 画像処理セッションを開始し、パラメータ更新と停止の操作を返す。
export function startLiveFlow(
  nodes: AppNode[],
  edges: Edge[],
  { updateProcessNode, onStatus, onError }: LiveFlowOptions,
  previewNodeIds?: string[],
): LiveFlowRun {
  const plan = createPlan(nodes, edges)
  let sessionId: string | undefined
  let pending: ParamsByNode | undefined = plan.paramsByNode
  let latestParamsKey: string | undefined = JSON.stringify(plan.paramsByNode)
  let lastStartedAt = -Infinity
  let seq = 0
  let stopped = false
  let timer: number | undefined
  let work: Promise<void> | undefined
  let closing: Promise<void> | undefined

  for (const id of plan.nodeIds) {
    updateProcessNode(id, { status: 'waiting', imageBase64: '', error: '' })
  }
  onStatus('セッションを作成しています…')

  // 最短レンダー間隔と処理中の状態を考慮して次のレンダーを予約する。
  function schedule() {
    if (stopped || work || !sessionId || pending === undefined || timer !== undefined) return

    const delay = Math.max(0, RENDER_INTERVAL_MS - (performance.now() - lastStartedAt))
    timer = window.setTimeout(() => {
      timer = undefined
      const id = sessionId
      const params = pending

      if (stopped || work || !id || params === undefined) return

      const elapsed = performance.now() - lastStartedAt
      if (elapsed < RENDER_INTERVAL_MS) {
        schedule()
        return
      }

      pending = undefined
      lastStartedAt = performance.now()
      runWork(() => render(id, params))
    }, Math.ceil(delay))
  }

  // 非同期処理を実行し、完了後の再予約とエラー通知を管理する。
  function runWork(task: () => Promise<void>) {
    const current = task()
    work = current

    void current.then(
      () => {
        work = undefined
        schedule()
      },
      (cause: unknown) => {
        work = undefined
        if (stopped) return

        const { message, nodeIds } = getLiveFlowError(cause)
        onError(message, nodeIds)
      }
    )
  }

  // プレビューレンダーを実行して結果画像を取得し、各ノードを更新する。
  async function render(id: string, params: ParamsByNode) {
    for (const nodeId of plan.nodeIds) {
      updateProcessNode(nodeId, { status: 'running', error: '' })
    }

    const response = await CreateRender(id, {
      seq: ++seq,
      mode: 'preview',
      paramsByNode: params,
      previewNodeIds: previewNodeIds ?? plan.nodeIds,
    })
    if (stopped) return

    const previews = new Map<string, string>()
    for (const file of response.files) {
      if (file.kind !== 'preview' || !file.nodeId || !plan.nodeIds.includes(file.nodeId)) continue

      const blob = await GetRenderFile(id, response.renderId, file.id)
      if (stopped) return

      previews.set(file.nodeId, await readPreview(blob))
      if (stopped) return
    }

    if (previews.size === 0) {
      throw new Error('バックエンドからプレビュー画像が返されませんでした')
    }

    for (const nodeId of plan.nodeIds) {
      const imageBase64 = previews.get(nodeId)
      if (imageBase64) {
        updateProcessNode(nodeId, { imageBase64, status: 'success', error: '' })
      } else {
        updateProcessNode(nodeId, {
          imageBase64: '',
          status: 'idle',
          error: '',
        })
      }
    }

    const thresholds = Object.values(params).flatMap((values) => {
      const threshold = values.threshold
      return typeof threshold === 'number' ? [threshold] : []
    })
    onStatus(thresholds.length
      ? `プレビューに使用した閾値 ${thresholds.join('、')}`
      : 'プレビューを更新しました')
  }

  runWork(async () => {
    const file = await createUploadFile(plan.inputImage).catch((cause: unknown) => {
      const message = cause instanceof Error && cause.name !== 'InvalidCharacterError'
        ? cause.message
        : '入力画像を読み込めませんでした'
      throw new LiveFlowNodeError(message, [plan.inputId])
    })
    if (stopped) return
    const session = await CreateSession(plan.request, file)
    sessionId = session.sessionId
  })

  return {
    // 最新のパラメータを検証し、変更があれば次のレンダーを予約する。
    update(currentNodes) {
      if (stopped) return

      const nodeById = new Map(currentNodes.map((node) => [node.id, node]))
      let params: ParamsByNode

      try {
        const entries: Array<[string, Record<string, number>]> = []
        for (const id of plan.nodeIds) {
          const node = nodeById.get(id)
          if (node?.type !== 'imageProcess') return

          const values = readParams(node)
          if (Object.keys(values).length) entries.push([id, values])
        }
        params = Object.fromEntries(entries)
      } catch {
        // 空欄や範囲外の値を入力している途中は送信を保留する。
        pending = undefined
        latestParamsKey = undefined
        return
      }

      const key = JSON.stringify(params)
      if (key === latestParamsKey) return

      latestParamsKey = key
      pending = params
      schedule()
    },
    // 新しいレンダーを止め、処理中の通信完了を待ってセッションを削除する。
    stop() {
      if (closing) return closing

      stopped = true
      pending = undefined
      if (timer !== undefined) window.clearTimeout(timer)

      const currentWork = work
      closing = (async () => {
        // セッション作成中に停止された場合も、作成結果を受けてから削除する。
        await currentWork?.catch(() => undefined)
        if (sessionId) await DeleteSession(sessionId)
      })()

      return closing
    },
  }
}
