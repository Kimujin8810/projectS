// ワークスペースの初期取得・通信中に編集を制限する表示
import type { useWorkspaceDocument } from '@/shared/hooks/workspace/useWorkspaceDocument'

// 通信中の編集を防ぐ。初回取得に失敗した場合は再試行と明示的な新規作成を用意する。
export default function WorkspaceBlocker({ document }: {
  document: ReturnType<typeof useWorkspaceDocument>
}) {
  if (document.ready && !document.busy) return null
  return (
    <div className="ws-blocker" role="status">
      {!document.ready && document.message ? <>
        <p>{document.message}</p>
        <button type="button" onClick={document.retry}>再試行</button>
        <button type="button" onClick={document.startBlank}>下書きを破棄して新規作成</button>
      </> : '処理中…'}
    </div>
  )
}
