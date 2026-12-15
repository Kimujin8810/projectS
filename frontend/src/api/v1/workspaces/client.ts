import { apiClient } from "../../apiClient";
import type {
    CreateWorkspaceRequestType,
    CreateWorkspaceResponseType,
    ListWorkspacesRequestType,
    ListWorkspacesResponseType,
    GetWorkspaceResponseType,
    UpdateWorkspaceRequestType,
    UpdateWorkspaceResponseType,
} from "../../../types/api.db.types";

const PREFIX = "/api/v1/workspaces"

export const CreateWorkspace = async (
    request: CreateWorkspaceRequestType
): Promise<CreateWorkspaceResponseType> => {
    return await apiClient<CreateWorkspaceResponseType>(
        PREFIX,
        {
            method: "POST",
            body: JSON.stringify(request),
        }
    )
}

export const ListWorkspaces = async (
    request: ListWorkspacesRequestType = {}
): Promise<ListWorkspacesResponseType> => {
    const params = new URLSearchParams()
    if (request.scope !== undefined) params.set("scope", request.scope)
    if (request.limit !== undefined) params.set("limit", String(request.limit))
    if (request.cursor != null) params.set("cursor", request.cursor)

    const query = params.toString()
    return apiClient<ListWorkspacesResponseType>(
        query ? `${PREFIX}?${query}` : PREFIX
    )
}

export const GetWorkspace = async (
    workspaceId: string
): Promise<GetWorkspaceResponseType> => {
    return apiClient<GetWorkspaceResponseType>(
        `${PREFIX}/${encodeURIComponent(workspaceId)}`
    )
}

export const UpdateWorkspace = async (
    workspaceId: string,
    request: UpdateWorkspaceRequestType
): Promise<UpdateWorkspaceResponseType> => {
    return await apiClient<UpdateWorkspaceResponseType>(
        `${PREFIX}/${encodeURIComponent(workspaceId)}`,
        {
            method: "PATCH",
            body: JSON.stringify(request),
        }
    )
}

export const DeleteWorkspace = async (
    workspaceId: string
): Promise<void> => {
    return apiClient<void>(
        `${PREFIX}/${encodeURIComponent(workspaceId)}`,
        {
            method: "DELETE",
        },
        'void',
    )
}
