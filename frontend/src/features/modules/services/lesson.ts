// 教材やワークフローをモジュール登録用の形式へ変換
import type { CreateWorkspaceRequestType } from '@/shared/types/api.db.types'
import { restoreWorkspace } from '@/shared/services/workspaceDeserializer'
import { fromFlow } from '@/shared/services/modules/workspace'
import type { ModuleSource, SourceNode } from '@/shared/types/module.types'
import { check } from '@/shared/services/modules/definition'

// React Flow を使わない教材用。表示順に並んだ処理だけの配列を受け取る。
export function fromSteps(steps: readonly Omit<SourceNode, 'id'>[]): ModuleSource {
    const nodes = steps.map((step, i) => ({ ...step, id: 'lesson' + i }))
    const edges = nodes.slice(1).map((node, i) => ({ source: nodes[i].id, target: node.id }))
    return { nodes, edges }
}

// Sessions API 形式の教材は from / to を分割する。画像入力は登録対象から除外する。
export function fromWorkflow(
    workflow: { nodes: readonly SourceNode[]; edges: readonly { from: string; to: string }[] },
    selectedIds?: readonly string[],
): ModuleSource {
    const edges = workflow.edges.map(({ from, to }) => {
        const [source, sourceHandle, ...extraFrom] = from.split('.')
        const [target, targetHandle, ...extraTo] = to.split('.')
        check(source && target && !extraFrom.length && !extraTo.length &&
            sourceHandle === 'image' && targetHandle === 'input', '教材の接続形式を確認してください。')
        return { source, target, sourceHandle, targetHandle }
    })
    return { nodes: workflow.nodes, edges, selectedIds }
}

// 教材一覧では未選択が通常の状態。選択情報を外し、教材内の全処理を対象とする。
export function fromStoredLesson(lesson: CreateWorkspaceRequestType): ModuleSource {
    const page = restoreWorkspace(lesson)
    const { nodes, edges } = fromFlow(page.nodes, page.edges)
    return { nodes, edges }
}
