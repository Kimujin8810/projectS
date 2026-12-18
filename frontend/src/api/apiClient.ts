export const API_BASE = "http://localhost:8000"

import type {
  ImageProcessRequestType,
  ImageProcessResponseType,
} from "@/shared/types/api.image.types"

export const apiClient = async <T>(
  endPoint: string,
  options?: RequestInit,
  responseType: 'json' | 'blob' | 'void' = 'json',
): Promise<T> => {
  const headers = new Headers(options?.headers)

  if (options?.body instanceof FormData) {
    headers.delete('Content-Type')
  } else if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const res = await fetch(`${API_BASE}${endPoint}`, {
    ...options,
    headers,
  })

  if (!res.ok) {
    throw new Error('API request failed')
  }

  if (responseType === 'void' || res.status === 204) {
    return undefined as T
  }

  if (responseType === 'blob') {
    return res.blob() as Promise<T>
  }

  return res.json() as Promise<T>
}

export const ImageProcessRequest = (
  requestData: ImageProcessRequestType,
): Promise<ImageProcessResponseType> => {
  return apiClient<ImageProcessResponseType>("/imageProcess", {
    method: "POST",
    body: JSON.stringify(requestData),
  })
}
