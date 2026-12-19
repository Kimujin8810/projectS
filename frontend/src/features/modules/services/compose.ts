// モジュールの構成手順と公開・固定パラメータの保持および組み立て
import type { Definition, ModuleSource, SourceNode } from '@/shared/types/module.types'
import { operation } from '@/shared/services/modules/definition'
import { expandModule } from '@/shared/services/modules/expand'

export type Part = {
    label: string
    unchecked?: string[]
} & ({
    kind: 'operation'
    type: string
    params?: SourceNode['params']
    editableKeys?: ReadonlySet<string>
} | { kind: 'module'; definition: Definition })

// 保存された処理順と設定を復元する。保存時に展開された子モジュールは個々の処理として扱う。
export function restoreParts(definition: Definition): Part[] {
    const { nodes } = definition.graph
    const steps = expandModule(definition, nodes.map((node) => node.id), {})
    const exposed = new Set(definition.interface.parameters.map((p) => p.target))
    return steps.map(({ id, type, params }) => ({
        kind: 'operation',
        label: operation(type).label,
        type,
        params,
        editableKeys: new Set(Object.keys(params).filter((key) => exposed.has(id + '.' + key))),
    }))
}

// 順番を変えてもチェック状態が別の処理に移らないよう、手順ごとの相対位置で記録する。
export function rememberChecks(parts: Part[], definition: Definition, targets: string[]): Part[] {
    const checked = new Set(targets)
    const unchecked = new Set(definition.interface.parameters
        .map((p) => p.target).filter((target) => !checked.has(target)))
    let index = 0
    return parts.map((part) => {
        const count = part.kind === 'module' ? part.definition.graph.nodes.length : 1
        const nodes = definition.graph.nodes.slice(index, index + count)
        index += count
        return {
            ...part, unchecked: nodes.flatMap((node, i) => Object.keys(node.params)
                .filter((key) => unchecked.has(node.id + '.' + key)).map((key) => i + '.' + key))
        }
    })
}

// 各手順で保持した非公開設定から、現在の公開パラメータの対象を復元する。
export function checkedTargets(parts: Part[], definition: Definition): string[] {
    const unchecked = new Set<string>()
    let index = 0
    for (const part of parts) {
        for (const local of part.unchecked ?? []) {
            const [offset, key] = local.split('.')
            unchecked.add(definition.graph.nodes[index + Number(offset)].id + '.' + key)
        }
        index += part.kind === 'module' ? part.definition.graph.nodes.length : 1
    }
    return definition.interface.parameters.map((p) => p.target).filter((target) => !unchecked.has(target))
}

// キャンバスにノードを置かず、選んだ順に1本の接続を作る。
export function compose(parts: readonly Part[]): ModuleSource {
    const nodes: SourceNode[] = []
    const editableKeysByNode = new Map<string, ReadonlySet<string>>()

    for (const part of parts) {
        if (part.kind === 'operation') {
            const id = 'step' + nodes.length
            nodes.push({ id, type: part.type, params: part.params })
            if (part.editableKeys) editableKeysByNode.set(id, part.editableKeys)
            continue
        }

        // 同じモジュールを複数使ってもIDを重複させず、固定値は変更不可のまま引き継ぐ。
        const { definition } = part
        const ids = definition.graph.nodes.map((_, i) => 'step' + (nodes.length + i))
        const targets = new Set(definition.interface.parameters.map((p) => p.target))
        definition.graph.nodes.forEach((node, i) => {
            const keys = Object.keys(node.params).filter((key) => targets.has(node.id + '.' + key))
            editableKeysByNode.set(ids[i], new Set(keys))
        })
        nodes.push(...expandModule(definition, ids, {}))
    }

    const edges = nodes.slice(1).map((node, i) => ({ source: nodes[i].id, target: node.id }))
    return { nodes, edges, editableKeysByNode }
}
