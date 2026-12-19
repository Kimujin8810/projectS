// モジュールの定義、処理順・端子・設定値を作成
import catalog from '@/shared/config/operations.json'
import type { OperationCatalog, ParameterDefinition } from '@/shared/types/operation.types'
import type { Definition, Exposed, ModuleSource, SourceNode, Step } from '@/shared/types/module.types'

const { operations } = catalog as OperationCatalog
const invalid = 'モジュールの形式または端子が正しくありません。'

// 条件を検証し、満たさない場合はエラーを投げる。
export function check(value: unknown, message = invalid): asserts value {
    if (!value) throw new Error(message)
}

// 配列ではないオブジェクトであることを検証してレコードとして返す。
export function record(value: unknown): Record<string, unknown> {
    check(value && typeof value === 'object' && !Array.isArray(value))
    return value as Record<string, unknown>
}

// 値が配列であることを検証する。
export function list(value: unknown) {
    check(Array.isArray(value))
    return value as unknown[]
}

// 使用可能な識別子の形式か検証する。
function identifier(value: unknown) {
    check(typeof value === 'string' && /^[a-zA-Z0-9_-]+$/.test(value) &&
        !Object.hasOwn(Object.prototype, value))
    return value
}

// 実行可能な処理は共通カタログにある1入力・1出力に限定する。
export function operation(type: string) {
    const op = operations.find((entry) => entry.type === type)
    check(op && op.inputs.length === 1 && op.inputs[0].required && op.inputs[0].id === 'input'
        && op.outputs.length === 1 && op.outputs[0].id === 'image',
        '未対応の処理です。標準の画像処理だけを選んでください。')
    return op
}

// パラメータ定義に従い数値の型と範囲を検証する。
function numberValue(value: unknown, spec: ParameterDefinition) {
    check(typeof value === 'number' || (typeof value === 'string' && value.trim() !== ''),
        spec.label + 'を入力してください。')
    const n = Number(value)
    check(Number.isFinite(n) && (spec.type !== 'integer' || Number.isInteger(n)) &&
        n >= spec.min && n <= spec.max, spec.label + 'の範囲や形式を確認してください。')
    return n
}

// 単一処理の種類と設定を検証し、保存用のステップに変換する。
function step(node: SourceNode): Step {
    const op = operation(node.type)
    const params = node.params === undefined ? {} : record(node.params)
    check(Object.keys(params).every((key) => Object.hasOwn(op.params, key)))
    const values = Object.entries(op.params).map(([key, spec]) =>
        [key, numberValue(Object.hasOwn(params, key) ? params[key] : spec.default, spec)])
    return { id: node.id, type: op.type, params: Object.fromEntries(values) }
}

// 接続順を復元する。選択順やキャンバス上の座標には依存しない。
function order(source: ModuleSource) {
    const all = new Map(source.nodes.map((n) => [n.id, n]))
    check(all.size === source.nodes.length && source.nodes.every((n) => n.id), 'ノードIDが不正です。')
    const ids = new Set(source.selectedIds ?? source.nodes.filter((n) => n.type !== 'imageInput').map((n) => n.id))
    for (const id of ids) {
        check(all.has(id), '存在しないノードが選択されています。')
        if (all.get(id)?.type === 'imageInput') ids.delete(id)
    }
    check(ids.size, '登録する画像処理を選んでください。画像入力は含めません。')
    const next = new Map<string, string>()
    const prev = new Set<string>()
    const incoming: string[] = []
    const outgoing: string[] = []
    for (const e of source.edges) {
        const a = ids.has(e.source)
        const b = ids.has(e.target)
        if (!a && !b) continue
        check(all.has(e.source) && all.has(e.target))
        if (a) check(e.sourceHandle == null || e.sourceHandle === 'image')
        if (b) check(e.targetHandle == null || e.targetHandle === 'input')
        if (!a) incoming.push(e.target)
        else if (!b) outgoing.push(e.source)
        else {
            check(!next.has(e.source) && !prev.has(e.target), '分岐・合流を含まない範囲を選んでください。')
            next.set(e.source, e.target)
            prev.add(e.target)
        }
    }
    const heads = [...ids].filter((id) => !prev.has(id))
    check(heads.length === 1, 'ひと続きの処理を選んでください。循環は登録できません。')
    const chain: Step[] = []
    for (let id: string | undefined = heads[0]; id !== undefined; id = next.get(id)) {
        check(chain.length < ids.size, '循環接続があります。')
        chain.push(step(all.get(id)!))
    }
    check(chain.length === ids.size, '循環または離れた処理があります。')
    check(incoming.length <= 1 && incoming.every((id) => id === heads[0]) &&
        outgoing.every((id) => id === chain.at(-1)!.id), '途中に外部接続があります。選択範囲を調整してください。')
    return chain
}

// 外部に出す設定だけを interface に残す。非公開の値も内部の初期値として保存する。
export function buildDefinition(source: ModuleSource, expose?: readonly string[]): Definition {
    const ordered = order(source)
    const nodes = ordered.map((n, i) => ({ ...n, id: 'n' + (i + 1) }))
    const edges = nodes.slice(1).map((n, i) => ({ from: nodes[i].id + '.image', to: n.id + '.input' }))
    const parameters: Exposed[] = []
    for (const [index, n] of nodes.entries()) {
        // 採番前の ID で項目を参照する。固定値も graph には残す。
        const editable = source.editableKeysByNode?.get(ordered[index].id)
        for (const [key, value] of Object.entries(n.params)) {
            if (editable && !editable.has(key)) continue
            const target = n.id + '.' + key
            if (!expose || expose.includes(target)) {
                parameters.push({ id: n.id + '_' + key, target, default: value })
            }
        }
    }
    check(!expose || expose.every((t) => parameters.some((p) => p.target === t)), '設定の参照先がありません。')
    return {
        graph: { nodes, edges },
        interface: {
            inputs: [{ id: 'image', targets: [nodes[0].id + '.input'] }],
            outputs: [{ id: 'image', source: nodes.at(-1)!.id + '.image' }],
            parameters,
        },
    }
}

// DB・教材 JSON・埋め込み定義は同じ境界で再検証し、必要な項目だけ取り込む。
export function parseDefinition(raw: unknown): Definition {
    const value = record(raw)
    const graph = record(value.graph)
    const api = record(value.interface)
    const steps = list(graph.nodes).map((item) => {
        const n = record(item)
        return step({ id: identifier(n.id), type: identifier(n.type), params: n.params as SourceNode['params'] })
    })
    const edges = list(graph.edges).map((item) => {
        const e = record(item)
        check(typeof e.from === 'string' && typeof e.to === 'string')
        const [source, out, ...a] = e.from.split('.')
        const [target, input, ...b] = e.to.split('.')
        check(!a.length && !b.length && out === 'image' && input === 'input')
        return { source, target }
    })
    const nodes = order({ nodes: steps, edges })
    const inputs = list(api.inputs)
    const outputs = list(api.outputs)
    check(inputs.length === 1 && outputs.length === 1)
    const input = record(inputs[0])
    const output = record(outputs[0])
    const targets = list(input.targets)
    const first = nodes[0].id + '.input'
    const last = nodes.at(-1)!.id + '.image'
    check(input.id === 'image' && targets.length === 1 && targets[0] === first &&
        output.id === 'image' && output.source === last)
    const keys = new Set<string>()
    const bound = new Set<string>()
    const parameters = list(api.parameters ?? []).map((item) => {
        const p = record(item)
        const id = identifier(p.id)
        const target = p.target
        check(typeof target === 'string' && !keys.has(id) && !bound.has(target))
        keys.add(id)
        bound.add(target)
        const [nodeId, key, ...extra] = target.split('.')
        const n = nodes.find((node) => node.id === nodeId)
        check(n && key && !extra.length && Object.hasOwn(n.params, key))
        const spec = operation(n.type).params[key]
        return { id, target, default: numberValue(p.default, spec) }
    })
    return {
        graph: {
            nodes,
            edges: nodes.slice(1).map((n, i) => ({ from: nodes[i].id + '.image', to: n.id + '.input' })),
        },
        interface: {
            inputs: [{ id: 'image', targets: [first] }],
            outputs: [{ id: 'image', source: last }],
            parameters,
        },
    }
}

// 公開パラメータが参照する内部処理とパラメータ定義を取得する。
export function parameterSpec(def: Definition, p: Exposed) {
    const [id, key] = p.target.split('.')
    const n = def.graph.nodes.find((item) => item.id === id)!
    const op = operation(n.type)
    const spec = op.params[key]
    return { ...spec, label: id + ' ' + op.label + '・' + spec.label, default: p.default }
}
