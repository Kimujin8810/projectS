import { auth, authReady, googleAuth } from '@/lib/firebase/auth'

export const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:8000"

import type {
  ImageProcessRequestType,
  ImageProcessResponseType,
} from "@/types/api.image.types"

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

  if (/^\/api\/v1\/(workspaces|modules)(?:[/?]|$)/.test(endPoint)) {
    await authReady
    const user = googleAuth.currentUser ?? auth.currentUser
    if (!user) throw new Error('ログインが必要です。')
    const token = await user.getIdToken()
    if (googleAuth.currentUser !== user && auth.currentUser !== user) throw new Error('ログイン中のユーザーが変更されました。')
    headers.set('Authorization', `Bearer ${token}`)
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
