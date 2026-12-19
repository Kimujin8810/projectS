// モジュールの保存・復元
import type { Edge } from '@xyflow/react'
import type { AppNode } from '@/shared/types/node.types'
import type { OperationDefinition } from '@/shared/types/operation.types'
import { check, parseDefinition, parameterSpec, record } from '@/shared/services/modules/definition'
import { moduleKey } from '@/shared/types/module.types'
import type { ModuleSource, ModuleRef, Snapshot } from '@/shared/types/module.types'

// 画面では既存の imageProcess とスライダーを再利用する。永続化する種別は customModule。
export type ModuleOperation = OperationDefinition & {
    type: 'customModule'
    moduleRef: ModuleRef
    snapshot: Snapshot
}

// 画像処理ノードが自作モジュールであれば、その定義を取得する。
export function moduleOf(node: AppNode): ModuleOperation | undefined {
    if (node.type !== 'imageProcess') return
    return asModule(node.data.operation)
}

// 画像処理定義が自作モジュールか判定し、必要な参照情報を検証する。
export function asModule(op: OperationDefinition): ModuleOperation | undefined {
    if (op.type !== 'customModule') return
    check('moduleRef' in op && 'snapshot' in op, 'モジュール定義がありません。')
    return op as ModuleOperation
}

// React Flowのノードと接続線をモジュール登録用の共通形式に変換する。
export function fromFlow(nodes: AppNode[], edges: Edge[]): ModuleSource {
    return {
        nodes: nodes.map((node) => node.type === 'imageInput'
            ? { id: node.id, type: 'imageInput' }
            : { id: node.id, type: node.data.operation.type, params: node.data.paramValues }),
        edges,
        selectedIds: nodes.filter((n) => n.selected).map((n) => n.id),
    }
}

// モジュール参照のIDと版番号を検証する。
function readRef(value: unknown): ModuleRef {
    const { id, version } = record(value)
    check(typeof id === 'string' && id.length > 0 && !id.includes('/') &&
        typeof version === 'number' && Number.isSafeInteger(version) && version > 0)
    return { id, version }
}

// API 詳細と教材の固定定義に共通の変換。一覧の概要だけでは作らない。
export function moduleOperation(value: unknown): ModuleOperation {
    const data = record(value)
    const ref = readRef(data)
    const title = data.title
    check(typeof title === 'string' && title.trim() && title.length <= 200)
    const def = parseDefinition(data)
    return {
        type: 'customModule',
        label: '◆ ' + title,
        moduleRef: ref,
        snapshot: { title, ...def },
        inputs: [{ id: 'image', label: '画像', dataType: 'image', required: true }],
        outputs: [{ id: 'image', label: '出力画像', dataType: 'image' }],
        params: Object.fromEntries(def.interface.parameters.map((p) => [p.id, parameterSpec(def, p)])),
    }
}

// 同じ版の定義はワークスペースに一度だけ保存。未使用の版は含めない。
export function embeddedModules(nodes: AppNode[]) {
    const entries = new Map<string, Snapshot>()
    for (const node of nodes) {
        const op = moduleOf(node)
        if (op) entries.set(moduleKey(op.moduleRef), op.snapshot)
    }
    return entries.size ? { embeddedModules: Object.fromEntries(entries) } : {}
}

// ワークスペースに埋め込まれた定義から自作モジュールを復元する。
export function restoreModule(item: Record<string, unknown>, embedded: unknown) {
    const ref = readRef(item.moduleRef)
    const map = record(embedded)
    const key = moduleKey(ref)
    check(Object.hasOwn(map, key), '保存時の定義が見つかりません。' + key)
    return moduleOperation({ ...record(map[key]), ...ref })
}
