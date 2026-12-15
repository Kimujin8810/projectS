import { apiClient } from "../../apiClient";
import type { 
    CreateSessionResponseType,
     CreateSessionRequestType, 
     CreateRenderRequestType,
     CreateRenderResponseType
} from "../../../types/api.sessions.types";

const PREFIX = "/api/v1/sessions"

export const CreateSession = async (
    request: CreateSessionRequestType,
    image: File
): Promise<CreateSessionResponseType> => {
    const formData = new FormData()
    formData.append('request', JSON.stringify(request))
    formData.append('file_a', image)
    return await apiClient<CreateSessionResponseType>(
        `${PREFIX}`,
        {
            method: "POST",
            body: formData,
        }
    )
}

export const CreateRender = async (
    sessionId: string,
    request: CreateRenderRequestType
): Promise<CreateRenderResponseType> => {
    return await apiClient<CreateRenderResponseType>(
        `${PREFIX}/${encodeURIComponent(sessionId)}/renders`,
        {
            method: "POST",
            body: JSON.stringify(request)
        }
    )
}

export const GetRenderFile = async (
    sessionId: string,
    renderId: string,
    fileId: string
): Promise<Blob> => {
    return apiClient<Blob>(
        `${PREFIX}/${encodeURIComponent(sessionId)}/renders/${encodeURIComponent(renderId)}/files/${encodeURIComponent(fileId)}`,
        undefined,
        'blob',
    )
}

export const DeleteSession = async (
    sessionId: string,
): Promise<void> => {
    return apiClient<void>(
        `${PREFIX}/${encodeURIComponent(sessionId)}`,
        {
            method: "DELETE"
        },
        'void',
    )
}


