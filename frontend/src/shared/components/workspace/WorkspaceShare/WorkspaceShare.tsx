// 対象ワークスペースの共有URLを表示してコピーする機能
import { useState } from 'react'
import { shareUrl } from '@/shared/services/workspaceUrl'

// 表示中の作業ではなく「…」を押した行の ID からリンクを作る。
export default function WorkspaceShare({ id }: { id: string }) {
  const [status, setStatus] = useState('')
  const url = shareUrl(id)
  // 共有URLをクリップボードへコピーし、結果を表示する。
  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setStatus('コピーしました')
    } catch {
      setStatus('URL を選択してコピーしてください。')
    }
  }
  return <>
    <button type="button" onClick={() => void copy()}>共有リンクをコピー</button>
    {status && <small role="status">{status}</small>}
    {status && <input value={url} readOnly aria-label="共有リンク" onFocus={(e) => e.currentTarget.select()} />}
  </>
}
