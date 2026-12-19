// 画像処理セッションAPIのリクエスト／レスポンス型定義
// POST api/v1/sessions
// Request JSON
export type CreateSessionRequestType = {
    workflow: {
        nodes: Array<{
            id: string
            type: string
            params?: Record<string, unknown>
        }>
        edges: Array<{
            from: string
            to: string
        }>
        output: {
            source: string
            formatSourceInputId: string
        }
    }
    inputs: Record<
        string,
        {
            kind: 'upload'
            field: string
        }
    >
}

// Response JSON
export type CreateSessionResponseType = {
    sessionId: string
}

// POST /api/v1/sessions/{sessionId}/renders
// Request JSON
export type CreateRenderRequestType = {
    seq: number,
    mode: 'preview' | 'full',
    paramsByNode?: Record<string, Record<string, unknown>>
    previewNodeIds?: string[]
}

// Response JSON
export type RenderFileType = {
    id: string
    kind: 'output' | 'preview'
    nodeId?: string
    mimeType: string
    fileName: string
}

export type CreateRenderResponseType = {
    seq: number
    renderId: string
    warnings: Record<string, unknown>[]
    files: RenderFileType[]
}
