// ワークスペースの未保存状態を検出し、通常作業の下書きと離脱確認を管理する。
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Viewport } from '@xyflow/react'
import { createWorkspaceRequest } from '@/shared/services/workspaceSerializer'
import { inputFiles, writeBackup } from '@/shared/services/workspaceBackup'
import type { Editor, Target } from '@/shared/types/workspace.types'

// ノードの選択状態や実行結果、ズームだけでは未保存にしない。
export function useWorkspaceBackup(
  editor: Editor, viewport: Viewport, uid: string, target: Target | null, ready: boolean,
  storeDraft = true,
) {
  const { title, description, nodes, edges } = editor
  const [warning, setWarning] = useState('')
  const [dirty, setDirty] = useState(false)
  const reset = useRef(false)
  // 現在の編集内容から保存・下書き用のリクエストデータを生成する。
  const request = useMemo(() => ({
    ...createWorkspaceRequest(title, description, { nodes, edges, viewport }),
    title, // 入力途中の空白を含めて下書きに残す
  }), [title, description, nodes, edges, viewport])
  const lastViewport = useRef<Viewport | null>(null)
  const positions = request.layout?.positions
  const signature = JSON.stringify([title, description, request.graph, positions])
  const inputs = inputFiles(nodes)
  const previous = useRef({ signature, inputs, images: '[]' })

  // 読み込み・保存による置き換えはユーザーの編集と区別する。
  function resetDirty(next: boolean) {
    reset.current = true
    setDirty(next)
  }

  // 編集内容と入力画像の変更を検出し、未保存状態と下書き保存を更新する。
  useLayoutEffect(() => {
    if (!ready) return
    const prev = previous.current
    const changedFiles = reset.current || inputs.length !== prev.inputs.length ||
      inputs.some(([id, src], i) => id !== prev.inputs[i][0] || src !== prev.inputs[i][1])
    const edited = !reset.current && (prev.signature !== signature || changedFiles)
    const images = storeDraft && changedFiles ? JSON.stringify(inputs) : prev.images
    const needsWrite = reset.current || edited || lastViewport.current !== viewport
    reset.current = false
    previous.current = { signature, inputs, images }
    lastViewport.current = viewport
    if (edited) setDirty(true)
    if (storeDraft && needsWrite) {
      setWarning(writeBackup(uid, { request, target, dirty: dirty || edited }, images))
    }
  })

  // 離脱時にネットワーク保存は行わない。未保存の間だけブラウザの確認を有効にする。
  useEffect(() => {
    if (!dirty) return
    // 未保存の変更があるときにブラウザの離脱確認を有効にする。
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  return { dirty, resetDirty, warning, request }
}
