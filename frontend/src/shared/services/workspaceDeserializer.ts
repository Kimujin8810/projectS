// 保存データを検証してワークスペースのノード・接続・配置を復元する。
import type { Edge } from '@xyflow/react'
import type { AppNode } from '@/shared/types/node.types'
import type { OperationCatalog } from '@/shared/types/operation.types'
import type { CreateWorkspaceRequestType } from '@/shared/types/api.db.types'
import type { Restored } from '@/shared/types/workspace.types'
import { restoreModule } from '@/shared/services/modules/workspace'
import catalog from '@/shared/config/operations.json'

const { operations } = catalog as OperationCatalog
export const defaultViewport = { x: 0, y: 0, zoom: 1 }

// 公開データも含め、受け取った JSON をそのまま React Flow に渡さない。
function check(value: unknown): asserts value {
  if (!value) throw new Error('読み込めないノード、端子、または配置情報があります。')
}

// 値が配列以外のオブジェクトであることを検証する。
function record(value: unknown): Record<string, unknown> {
  check(value && typeof value === 'object' && !Array.isArray(value))
  return value as Record<string, unknown>
}

// 値が配列であることを検証する。
function list(value: unknown): unknown[] {
  check(Array.isArray(value))
  return value
}

// 識別子が空でない文字列であることを検証する。
function id(value: unknown) {
  check(typeof value === 'string' && value.length > 0)
  return value
}

// 座標のx・yが有限の数値であることを検証する。
function point(value: unknown) {
  const { x, y } = record(value)
  check(typeof x === 'number' && Number.isFinite(x) && typeof y === 'number' && Number.isFinite(y))
  return { x, y }
}

// 保存済みの処理名から現在の定義を引き直し、実行結果は初期化する。
export function restoreWorkspace(request: CreateWorkspaceRequestType): Restored {
  const { title, description = '' } = request
  check(typeof title === 'string' && typeof description === 'string')
  const graph = record(request.graph)
  const layout = record(request.layout ?? {})
  const positions = new Map<string, { x: number; y: number }>()
  for (const item of list(layout.positions ?? [])) {
    const entry = record(item)
    positions.set(id(entry.id), point(entry.position))
  }
  const view = record(layout.viewport ?? defaultViewport)
  check(typeof view.zoom === 'number' && Number.isFinite(view.zoom) && view.zoom > 0)
  const viewport = { ...point(view), zoom: view.zoom }

  const byId = new Map<string, AppNode>()
  for (const raw of list(graph.nodes)) {
    const item = record(raw)
    const key = id(item.id)
    check(!byId.has(key))
    const position = positions.get(key) ?? { x: 50 + byId.size * 360, y: 70 }
    const base = { id: key, position, dragHandle: '.node-header' }
    if (item.type === 'imageInput') {
      byId.set(key, { ...base, type: 'imageInput', data: { label: '画像入力', imageBase64: '' } })
      continue
    }
    const operation = item.type === 'customModule'
      ? restoreModule(item, graph.embeddedModules)
      : operations.find((op) => op.type === item.type)
    check(operation)
    const params = record(item.params ?? {})
    check(Object.keys(params).every((name) => Object.hasOwn(operation.params, name)))
    const paramValues = Object.fromEntries(Object.entries(operation.params).map(([name, spec]) => {
      const value = params[name] ?? spec.default
      check(typeof value === 'string' || typeof value === 'number')
      return [name, String(value)]
    }))
    byId.set(key, {
      ...base, type: 'imageProcess',
      data: {
        operation, paramValues, label: operation.label, processName: operation.type,
        imageBase64: '', status: 'idle', error: '',
      },
    })
  }

  // 同じ ID、参照先の欠落、存在しない端子があれば、現在の編集画面は置き換えない。
  const ids = new Set<string>()
  const edges: Edge[] = list(graph.edges).map((raw) => {
    const item = record(raw)
    const key = id(item.id)
    check(!ids.has(key))
    ids.add(key)
    const source = byId.get(id(item.source))
    const target = byId.get(id(item.target))
    check(source && target?.type === 'imageProcess')
    const outputs = source.type === 'imageInput'
      ? ['image-output']
      : source.data.operation.outputs.map((port) => port.id)
    const inputs = target.data.operation.inputs.map((port) => port.id)
    const sourceHandle = id(item.sourceHandle ?? (outputs.length === 1 ? outputs[0] : null))
    const targetHandle = id(item.targetHandle ?? (inputs.length === 1 ? inputs[0] : null))
    check(outputs.includes(sourceHandle) && inputs.includes(targetHandle))
    return { id: key, source: source.id, target: target.id, sourceHandle, targetHandle }
  })
  return { title, description, nodes: Array.from(byId.values()), edges, viewport }
}
