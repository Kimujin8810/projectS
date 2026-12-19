// モジュールの定義
// 教材・React Flow は、選択部分をこの共通形式に変換して渡す。
export type SourceNode = {
    id: string
    type: string
    params?: Record<string, string | number>
}
export type SourceEdge = {
    source: string
    target: string
    sourceHandle?: string | null
    targetHandle?: string | null
}
export type ModuleSource = {
    nodes: readonly SourceNode[]
    edges: readonly SourceEdge[]
    selectedIds?: readonly string[]
    // 登録時だけ使用。未指定の処理は全設定が候補。空の集合ならすべて固定。
    editableKeysByNode?: ReadonlyMap<string, ReadonlySet<string>>
}

export type Step = { id: string; type: string; params: Record<string, number> }
export type Exposed = { id: string; target: string; default: number }
export type Definition = {
    graph: { nodes: Step[]; edges: { from: string; to: string }[] }
    interface: {
        inputs: { id: string; targets: string[] }[]
        outputs: { id: string; source: string }[]
        parameters: Exposed[]
    }
}
export type ModuleRef = { id: string; version: number }
export type Snapshot = Definition & { title: string }
// モジュールIDと版番号を組み合わせた識別キーを生成する。
export const moduleKey = (ref: ModuleRef) => ref.id + '@' + ref.version
