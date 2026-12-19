// モジュールの保存定義を実行時の内部処理と設定値に展開する。
import type { Definition } from '@/shared/types/module.types'

// セッション中は同じ内部 ID を使う。最終段だけ外側の ID を残し、プレビューの宛先にする。
export function expandModule(def: Definition, ids: readonly string[], params: Record<string, string>) {
    if (ids.length !== def.graph.nodes.length || new Set(ids).size !== ids.length) {
        throw new Error('内部ノード ID が不正です。')
    }
    const values = new Map(def.interface.parameters.map((p) =>
        [p.target, params[p.id] ?? String(p.default)]))
    return def.graph.nodes.map((step, index) => ({
        id: ids[index],
        type: step.type,
        params: Object.fromEntries(Object.entries(step.params).map(([key, value]) =>
            [key, values.get(step.id + '.' + key) ?? String(value)])),
    }))
}
