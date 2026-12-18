import { apiClient } from "@/api/apiClient"
import type { OperationCatalog } from "@/shared/types/operation.types"

const PREFIX = "/api/v1/operations"

export type ExecuteOperationRequest = {
  imageBase64: string
  operation: string
  params?: Record<string, number | string | boolean>
}

export type ExecuteOperationResponse = {
  condition: string
  imageBase64: string
  operation: string
}

export const ListOperations = (): Promise<OperationCatalog> => {
  return apiClient<OperationCatalog>(PREFIX)
}

export const ExecuteOperation = (
  operation: string,
  request: ExecuteOperationRequest,
): Promise<ExecuteOperationResponse> => {
  return apiClient<ExecuteOperationResponse>(
    `${PREFIX}/${encodeURIComponent(operation)}`,
    {
      method: "POST",
      body: JSON.stringify(request),
    },
  )
}
