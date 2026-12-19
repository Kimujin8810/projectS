// 自作モジュールへの登録
import type { Edge } from '@xyflow/react'
import type { AppNode } from '@/shared/types/node.types'
import type { ModuleSource } from '@/shared/types/module.types'
import { check } from '@/shared/services/modules/definition'
import { fromFlow, moduleOf } from '@/shared/services/modules/workspace'
import { compileFlow } from './moduleLiveFlow'

// 作業画面の登録用。表示中のノードと接続は変更しない。
export function fromSelection(nodes: AppNode[], edges: Edge[]): ModuleSource {
    const selected = new Set(nodes.filter((node) => node.selected).map((node) => node.id))
    if (!nodes.some((node) => node.selected && moduleOf(node))) {
        return fromFlow(nodes, edges)
    }

    // 実行時と同じ端子変換とパラメーター代入を使い、外側との接続も検証用に残す。
    const plan = compileFlow(nodes, edges, selected)
    const flat = plan.project(nodes)
    const editableKeysByNode = new Map<string, ReadonlySet<string>>()

    for (const node of nodes) {
        const path = plan.paths.get(node.id)
        if (!path) continue
        const op = moduleOf(node)
        check(op && path.length === op.snapshot.graph.nodes.length, 'モジュールの内部構成を確認してください。')

        // 元の設定先を、今回の配置に割り振った内部 ID に対応付ける。
        const targets = new Set(op.snapshot.interface.parameters.map((p) => p.target))
        op.snapshot.graph.nodes.forEach((step, index) => {
            const keys = Object.keys(step.params).filter((key) => targets.has(step.id + '.' + key))
            editableKeysByNode.set(path[index], new Set(keys))
        })
    }

    // 最終段は元の ID を引き継ぐ。中間段は owners から選択元を調べる。
    const selectedIds = flat
        .filter((node) => selected.has(plan.owners.get(node.id) ?? node.id))
        .map((node) => node.id)
    return { ...fromFlow(flat, plan.edges), selectedIds, editableKeysByNode }
}
