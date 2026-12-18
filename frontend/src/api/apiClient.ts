import { auth, authReady, googleAuth } from '@/lib/firebase/auth'

export const API_BASE =
  import.meta.env.VITE_API_BASE || "http://localhost:8000"

export const CLOUD_API_BASE =
  import.meta.env.VITE_CLOUD_API_BASE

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

  let baseUrl = API_BASE

  if (/^\/api\/v1\/(workspaces|modules)(?:[/?]|$)/.test(endPoint)) {
    await authReady

    const user = googleAuth.currentUser ?? auth.currentUser

    if (!user) {
      throw new Error('ログインが必要です。')
    }

    const isCloudUser =
      googleAuth !== auth && googleAuth.currentUser === user

    if (isCloudUser) {
      if (!CLOUD_API_BASE) {
        throw new Error('クラウドAPIの接続先が未設定です。')
      }

      baseUrl = CLOUD_API_BASE
    }

    const token = await user.getIdToken()

    if ((googleAuth.currentUser ?? auth.currentUser) !== user) {
      throw new Error('ログイン中のユーザーが変更されました。')
    }

    headers.set('Authorization', `Bearer ${token}`)
  }

  const res = await fetch(`${baseUrl}${endPoint}`, {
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
