import { apiClient } from "../../apiClient";
import type {
    CreateModuleRequestType,
    CreateModuleResponseType,
    ListModulesRequestType,
    ListModulesResponseType,
    GetModuleResponseType,
    UpdateModuleRequestType,
    UpdateModuleResponseType,
} from "../../../types/api.db.types";

const PREFIX = "/api/v1/modules"

export const CreateModule = async (
    request: CreateModuleRequestType
): Promise<CreateModuleResponseType> => {
    return await apiClient<CreateModuleResponseType>(
        PREFIX,
        {
            method: "POST",
            body: JSON.stringify(request),
        }
    )
}

export const ListModules = async (
    request: ListModulesRequestType = {}
): Promise<ListModulesResponseType> => {
    const params = new URLSearchParams()
    if (request.scope !== undefined) params.set("scope", request.scope)
    if (request.limit !== undefined) params.set("limit", String(request.limit))
    if (request.cursor != null) params.set("cursor", request.cursor)

    const query = params.toString()
    return apiClient<ListModulesResponseType>(
        query ? `${PREFIX}?${query}` : PREFIX
    )
}

export const GetModule = async (
    moduleId: string
): Promise<GetModuleResponseType> => {
    return apiClient<GetModuleResponseType>(
        `${PREFIX}/${encodeURIComponent(moduleId)}`
    )
}

export const UpdateModule = async (
    moduleId: string,
    request: UpdateModuleRequestType
): Promise<UpdateModuleResponseType> => {
    return await apiClient<UpdateModuleResponseType>(
        `${PREFIX}/${encodeURIComponent(moduleId)}`,
        {
            method: "PATCH",
            body: JSON.stringify(request),
        }
    )
}

export const DeleteModule = async (
    moduleId: string
): Promise<void> => {
    return apiClient<void>(
        `${PREFIX}/${encodeURIComponent(moduleId)}`,
        {
            method: "DELETE",
        },
        'void',
    )
}
