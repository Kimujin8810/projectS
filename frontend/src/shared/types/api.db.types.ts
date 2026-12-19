// ワークスペース・モジュールAPIのリクエスト／レスポンス型定義
// Workspaces / Modules 共通
type VisibilityType = 'private' | 'public'

type ListRequestType = {
    scope?: 'mine' | 'public'
    limit?: number
    cursor?: string
}

// PATCH は revision に加えて、少なくとも一つの変更項目が必要。
type ChangesType<T> = {
    [K in keyof T]-?: Required<Pick<T, K>> & Partial<Omit<T, K>>
}[keyof T]

type SummaryType = {
    id: string
    title: string
    description: string
    visibility: VisibilityType
    revision: number
    updatedAt: string
    thumbnailSpec?: Record<string, unknown>
}

// graph、layout、interface は現行の FastAPI では辞書として扱う。
type DetailType = SummaryType & {
    ownerUid: string
    createdAt: string
    graph: Record<string, unknown>
}

// POST /api/v1/workspaces
export type CreateWorkspaceRequestType = {
    title: string
    description?: string
    graph: Record<string, unknown>
    layout?: Record<string, unknown>
}

export type CreateWorkspaceResponseType = DetailType & {
    layout: Record<string, unknown>
}

// GET /api/v1/workspaces
export type ListWorkspacesRequestType = ListRequestType

export type ListWorkspacesResponseType = {
    items: SummaryType[]
    nextCursor: string | null
}

// GET /api/v1/workspaces/{workspaceId}
export type GetWorkspaceResponseType = CreateWorkspaceResponseType

// PATCH /api/v1/workspaces/{workspaceId}
// revision と、変更したい項目を一つ以上送る。
export type UpdateWorkspaceRequestType = {
    revision: number
} & ChangesType<CreateWorkspaceRequestType & { visibility: VisibilityType }>

export type UpdateWorkspaceResponseType = {
    id: string
    revision: number
}

// POST /api/v1/modules
export type CreateModuleRequestType = {
    title: string
    description?: string
    graph: Record<string, unknown>
    interface: Record<string, unknown>
}

export type CreateModuleResponseType = DetailType & {
    interface: Record<string, unknown>
    version: number
}

// GET /api/v1/modules
export type ListModulesRequestType = ListRequestType

export type ListModulesResponseType = {
    items: Array<SummaryType & { version: number }>
    nextCursor: string | null
}

// GET /api/v1/modules/{moduleId}
export type GetModuleResponseType = CreateModuleResponseType

// PATCH /api/v1/modules/{moduleId}
export type UpdateModuleRequestType = {
    revision: number
} & ChangesType<CreateModuleRequestType & { visibility: VisibilityType }>

export type UpdateModuleResponseType = {
    id: string
    revision: number
    version: number
}
