import { useCallback, useEffect, useRef, useState } from 'react'
import { WorkSidebar, WorkCanvas } from '@/features/work'
import { LearningCatalog, LearningNavigation } from '@/features/learning'
import { useDocument } from '@/shared/contexts/WorkspaceDocumentContext'
import WorkspaceBlocker from '@/shared/components/workspace/WorkspaceManager/WorkspaceBlocker'
import WorkspaceSidebar from '@/shared/components/workspace/WorkspaceSidebar'
import type { WorkspaceMode } from '@/shared/types/workspace.types'

type Props = {
  active: boolean
  onModeChange: (mode: WorkspaceMode) => void
  initialLessonId: string | null
}

type LearningView = 'catalog' | 'editor'

function LessonWorkspaceInfo({ onBack }: { onBack: () => void }) {
  const doc = useDocument()

  return (
    <section className="sidebar-section">
      <button type="button" className="sidebar-node-button" disabled={doc.running} onClick={onBack}>
        ← 教材一覧へ戻る
      </button>
      <label className="sidebar-field">
        ワークスペース名
        <input maxLength={200} required value={doc.title}
          onChange={(event) => doc.setTitle(event.target.value)} />
      </label>
      <label className="sidebar-field">
        説明・メモ
        <textarea maxLength={2000} value={doc.description}
          onChange={(event) => doc.setDescription(event.target.value)} />
      </label>
      <button type="button" className="sidebar-node-button"
        disabled={doc.running || doc.busy || !doc.title.trim()}
        onClick={() => void doc.save(true)}>
        マイワークスペースに保存
      </button>
      <small>現在のフローを非公開の新規ワークスペースとして保存します。入力画像は保存されません。</small>
      {doc.dirty && <small>未保存の変更があります。</small>}
      {doc.running && <small>画面を切り替えるには実行を停止してください。</small>}
    </section>
  )
}

export default function LearningWorkspaceScreen({ active, onModeChange, initialLessonId }: Props) {
  const doc = useDocument()
  const [view, setView] = useState<LearningView>('catalog')
  const [lessonId, setLessonId] = useState<string | null>(null)
  const pendingInitialLesson = useRef(initialLessonId)

  const openLesson = useCallback(async (id: string) => {
    if (!doc.ready || doc.busy || doc.running) return

    // 同じ教材なら編集内容を保持したまま再表示する。
    if (id === lessonId) {
      setView('editor')
      return
    }
    if (doc.dirty && !window.confirm('現在の教材には未保存の変更があります。破棄して別の教材を開きますか？')) {
      return
    }

    // 読み込みが成功するまで、現在の教材を置き換えない。
    const opened = await doc.navigate({ type: 'lesson', id }, false)
    if (opened) {
      setLessonId(id)
      setView('editor')
    }
  }, [doc, lessonId])

  useEffect(() => {
    if (!active || !doc.ready || doc.busy || !pendingInitialLesson.current) return
    const id = pendingInitialLesson.current
    pendingInitialLesson.current = null
    void openLesson(id)
  }, [active, doc.ready, doc.busy, openLesson])

  if (!active) return null

  function changeMode(mode: WorkspaceMode) {
    if (mode === 'learn') return
    if (doc.running) {
      doc.setMessage('実行を停止してから作業画面へ切り替えてください。')
      return
    }
    if (!doc.busy) onModeChange(mode)
  }

  const editing = view === 'editor'

  return (
    <>
      <WorkspaceBlocker document={doc} />
      <div className="workspace-layout" inert={!doc.ready || doc.busy}>
        <WorkspaceSidebar mode="learn" onModeChange={changeMode} workspaceInfo={null}>
          {editing ? (
            <>
              <LessonWorkspaceInfo onBack={() => setView('catalog')} />
              <WorkSidebar />
            </>
          ) : (
            <>
              {lessonId && (
                <button type="button" className="sidebar-node-button" onClick={() => setView('editor')}>
                  編集中の教材に戻る
                </button>
              )}
              <LearningNavigation />
            </>
          )}
          {doc.warning && <small role="alert">{doc.warning}</small>}
          {doc.message && <small role="status">{doc.message}</small>}
        </WorkspaceSidebar>
        {editing ? <WorkCanvas /> : <LearningCatalog onOpenLesson={(id) => void openLesson(id)} />}
      </div>
    </>
  )
}
