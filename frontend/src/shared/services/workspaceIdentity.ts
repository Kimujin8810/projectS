// ログイン中の利用者UIDを取得する。
import { auth, googleAuth } from '@/lib/firebase/auth'

// 現在ログイン中の利用者UIDを取得し、未ログインの場合はエラーにする。
export function workspaceUid(): string {
  const uid = googleAuth.currentUser?.uid ?? auth.currentUser?.uid
  if (!uid) throw new Error('ログインが必要です。')
  return uid
}
