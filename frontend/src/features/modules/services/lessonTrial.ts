// 教材の通常フローを保持し、比較用のモジュール分岐を追加
import type { GetModuleResponseType } from '@/shared/types/api.db.types'
import type { ModuleRef, Snapshot } from '@/shared/types/module.types'
import examples from '../config/lessonExamples.json'
import type { Restored } from '@/shared/types/workspace.types'
import type { ImageProcessNodeType } from '@/shared/types/node.types'
import { buildDefinition, check } from '@/shared/services/modules/definition'
import { fromFlow, moduleOperation } from '@/shared/services/modules/workspace'

// 設定がある教材だけに例を用意する。手順と初期値は教材の graph を再利用する。
export function getLessonExample(id: string | null) {
    return examples.find((example) => example.lessonId === id)
}

// 教材の定義から比較用モジュールを組み込む変換関数を作る。
export function exampleTransform(example: typeof examples[number]) {
    return (page: Restored) => {
        const { nodes, edges } = fromFlow(page.nodes, page.edges)
        const definition = buildDefinition({ nodes, edges })
        return appendTrial(page, {
            id: 'lesson:' + example.lessonId,
            version: example.version,
            title: example.title,
            ...definition,
        })
    }
}

// 手本を残したまま、同じ画像入力から比較用の枝を1本追加する。
export function appendTrial(page: Restored, item: GetModuleResponseType | (ModuleRef & Snapshot)): Restored {
    const inputs = page.nodes.filter((node) => node.type === 'imageInput')
    check(inputs.length === 1, '比較には画像入力が1つの教材を選んでください。')
    const input = inputs[0]
    const operation = moduleOperation(item)
    const paramValues = Object.fromEntries(
        Object.entries(operation.params).map(([key, spec]) => [key, String(spec.default)])
    )
    const node: ImageProcessNodeType = {
        id: crypto.randomUUID(),
        type: 'imageProcess',
        dragHandle: '.node-header',
        position: {
            x: input.position.x + 340,
            y: Math.max(...page.nodes.map((n) => n.position.y)) + 460,
        },
        data: {
            operation, paramValues, label: operation.label, processName: operation.type,
            imageBase64: '', status: 'idle', error: '',
        },
    }
    return {
        ...page,
        title: (page.title + '（比較）').slice(0, 200),
        nodes: [...page.nodes, node],
        edges: [...page.edges, {
            id: crypto.randomUUID(), source: input.id, sourceHandle: 'image-output',
            target: node.id, targetHandle: operation.inputs[0].id,
        }],
        viewport: { ...page.viewport, y: 24, zoom: Math.min(page.viewport.zoom, 0.65) },
    }
}
