// 同一タブのワークスペース下書きと入力画像をsessionStorageへ保存・復元する。
import type { Backup, Restored } from '@/shared/types/workspace.types'
import { restoreWorkspace } from './workspaceDeserializer'

// 同じタブ・同じ利用者・同じ保存先に限定する。処理結果やトークンは書き込まない。
const prefix = 'projects:workspace:v1:'
// 利用者UIDから下書きの保存キーを生成する。
const key = (uid: string) => prefix + encodeURIComponent(uid)

// 指定利用者の下書きと保存した入力画像を削除する。
export function clearBackup(uid: string) {
  sessionStorage.removeItem(key(uid))
  sessionStorage.removeItem(key(uid) + ':images')
}

// 画像入力ノードからIDと入力画像の組を抽出する。
export function inputFiles(nodes: Restored['nodes']) {
  return nodes.flatMap((n) => n.type === 'imageInput' && n.data.imageBase64
    ? [[n.id, n.data.imageBase64] as const] : [])
}

// 容量不足なら画像を外して処理構成を優先する。失敗を画面に通知する。
export function writeBackup(uid: string, data: Backup, images: string) {
  const main = key(uid)
  try {
    const text = JSON.stringify(data)
    try {
      sessionStorage.setItem(main, text)
    } catch {
      sessionStorage.removeItem(main + ':images')
      sessionStorage.setItem(main, text)
    }
    if (images === '[]') sessionStorage.removeItem(main + ':images')
    else if (sessionStorage.getItem(main + ':images') !== images) {
      sessionStorage.removeItem(main + ':images')
      try {
        sessionStorage.setItem(main + ':images', images)
      } catch {
        return '画像が大きいため、再読み込み後に画像を選び直してください。'
      }
    }
    return ''
  } catch {
    try { clearBackup(uid) } catch { /* ブラウザで保存が無効 */ }
    return '下書きを保持できません。再読み込み前に DB に保存してください。'
  }
}

// 指定保存先と一致する下書きを読み込み、ノードと入力画像を復元する。
export function readBackup(uid: string, id: string | null) {
  const raw = sessionStorage.getItem(key(uid))
  if (!raw) return null
  const data = JSON.parse(raw) as Backup
  if ((data.target?.id ?? null) !== id) return null
  if (data.target && (!Number.isInteger(data.target.revision) || data.target.revision < 1)) {
    throw new Error('下書きの更新番号を確認できません。')
  }
  const page = restoreWorkspace(data.request)
  const files = new Map<string, string>(JSON.parse(sessionStorage.getItem(key(uid) + ':images') ?? '[]'))
  for (const node of page.nodes) {
    const src = files.get(node.id)
    if (node.type === 'imageInput' && typeof src === 'string' && src.startsWith('data:image/')) {
      node.data.imageBase64 = src
    }
  }
  return { page, target: data.target, dirty: !!data.dirty }
}
