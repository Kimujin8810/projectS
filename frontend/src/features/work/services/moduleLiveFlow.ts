// 自作モジュールを内部処理に展開し、通常の画像処理セッションと連携する。
import type { Edge } from '@xyflow/react'
import type { AppNode, ImageProcessNodeType } from '@/shared/types/node.types'
import { getLiveFlowError, startLiveFlow } from './liveFlowExecutor'
import type { LiveFlowRun } from './liveFlowExecutor'
import { check, operation } from '@/shared/services/modules/definition'
import { expandModule } from '@/shared/services/modules/expand'
import { moduleOf } from '@/shared/services/modules/workspace'

export { getLiveFlowError }
type Options = Parameters<typeof startLiveFlow>[2]

// 既存ノードと衝突しない実行専用の ID を確保。画面・保存データは変更しない。
export function compileFlow(nodes: AppNode[], edges: Edge[], expandIds?: ReadonlySet<string>) {
    const used = new Set(nodes.map((n) => n.id))
    check(used.size === nodes.length, 'ノード ID が重複しています。')
    const owners = new Map<string, string>()
    const paths = new Map<string, string[]>()
    const links: Edge[] = []
    let serial = 0
    for (const n of nodes) {
        // 登録時は選択した範囲だけを展開する。実行時は従来どおり全体を展開する。
        if (expandIds && !expandIds.has(n.id)) continue
        const op = moduleOf(n)
        if (!op) continue
        const path = op.snapshot.graph.nodes.slice(1).map(() => {
            let id: string
            do { id = 'psm_' + (++serial) } while (used.has(id))
            used.add(id)
            owners.set(id, n.id)
            return id
        })
        path.push(n.id)
        paths.set(n.id, path)
        for (let i = 1; i < path.length; i++) {
            links.push({
                id: 'internal-' + path[i - 1], source: path[i - 1], target: path[i],
                sourceHandle: 'image', targetHandle: 'input',
            })
        }
    }

    const external = edges.map((edge) => {
        const path = paths.get(edge.target)
        if (!path) return edge
        check(edge.targetHandle === 'image', 'モジュールの入力端子が不正です。')
        return { ...edge, target: path[0], targetHandle: 'input' }
    })

    // 再実行時にも接続を維持し、変更された設定を同じ内部ノードへ渡す。
    function project(current: AppNode[]): AppNode[] {
        return current.flatMap<AppNode>((node) => {
            const path = paths.get(node.id)
            const op = moduleOf(node)
            if (!op || !path || node.type !== 'imageProcess') return [node]
            return expandModule(op.snapshot, path, node.data.paramValues).map((part): ImageProcessNodeType => {
                const def = operation(part.type)
                return {
                    id: part.id, type: 'imageProcess', position: node.position,
                    data: {
                        operation: def, label: def.label, processName: def.type,
                        paramValues: part.params, imageBase64: '', status: 'idle', error: '',
                    },
                }
            })
        })
    }
    // 内部ノードIDをキャンバス上のノードIDへ対応付けて重複を除く。
    const toCanvas = (ids: readonly string[]) => [...new Set(ids.map((id) => owners.get(id) ?? id))]
    return { project, edges: [...external, ...links], owners, paths, toCanvas }
}

// UI へは最終段の画像だけを返す。内部で発生したエラーは外側のノードに対応づける。
export function startModuleFlow(nodes: AppNode[], edges: Edge[], options: Options): LiveFlowRun {
    if (!nodes.some(moduleOf)) return startLiveFlow(nodes, edges, options)
    const visible = nodes.filter((n) => n.type === 'imageProcess').map((n) => n.id)
    check(visible.length <= 10, '現在のプレビュー上限は表示中の処理ノード10個です。')
    const plan = compileFlow(nodes, edges)
    try {
        const run = startLiveFlow(plan.project(nodes), plan.edges, {
            ...options,
            // 外側に表示されるノードに限って処理結果を反映する。
            updateProcessNode(id, data) {
                if (!plan.owners.has(id)) options.updateProcessNode(id, data)
            },
            // 内部ノードのエラーをキャンバス上のノードに対応付けて通知する。
            onError(message, ids) { options.onError(message, plan.toCanvas(ids)) },
        }, visible)
        // 更新されたノードを内部処理へ展開してから実行セッションに渡す。
        return { update: (next) => run.update(plan.project(next)), stop: run.stop }
    } catch (cause) {
        const error = getLiveFlowError(cause)
        throw Object.assign(new Error(error.message), { details: { nodeIds: plan.toCanvas(error.nodeIds) } })
    }
}
