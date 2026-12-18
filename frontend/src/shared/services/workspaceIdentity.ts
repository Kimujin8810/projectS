import { auth, googleAuth } from '@/lib/firebase/auth'

export function workspaceUid(): string {
  const uid = googleAuth.currentUser?.uid ?? auth.currentUser?.uid
  if (!uid) throw new Error('ログインが必要です。')
  return uid
}
