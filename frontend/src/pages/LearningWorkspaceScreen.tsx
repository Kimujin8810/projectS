// 教材一覧と教材ワークスペースの表示・切り替えを管理する。
import { useCallback, useEffect, useRef, useState } from 'react'
import { WorkSidebar, WorkCanvas } from '@/features/work'
import { LearningCatalog, LearningNavigation } from '@/features/learning'
import { exampleTransform, getLessonExample } from '@/features/modules'
import { useDocument } from '@/shared/contexts/WorkspaceDocumentContext'
import WorkspaceBlocker from '@/shared/components/workspace/WorkspaceManager/WorkspaceBlocker'
import WorkspaceSidebar from '@/shared/components/workspace/WorkspaceSidebar'
import type { LessonTransform, WorkspaceMode } from '@/shared/types/workspace.types'

type Props = {
  active: boolean
  onModeChange: (mode: WorkspaceMode) => void
  initialLessonId: string | null
}

type LearningView = 'catalog' | 'editor'

// 教材ワークスペースの操作と教材情報を表示する。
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
      {doc.dirty && <small>未保存の変更があります。</small>}
      {doc.running && <small>画面を切り替えるには実行を停止してください。</small>}
    </section>
  )
}

// 教材一覧と教材の編集画面を切り替え、教材の選択状態を管理する。
export default function LearningWorkspaceScreen({ active, onModeChange, initialLessonId }: Props) {
  const doc = useDocument()
  const [view, setView] = useState<LearningView>('catalog')
  const [lessonId, setLessonId] = useState<string | null>(null)
  const [showExample, setShowExample] = useState(false)
  const example = getLessonExample(lessonId)
  const pendingInitialLesson = useRef(initialLessonId)

  // 選択した教材を読み込み、必要に応じて比較用フローに変換して開く。
  const openLesson = useCallback(async (id: string, transform?: LessonTransform) => {
    if (!doc.ready || doc.busy || doc.running) return

    // 通常の再表示では編集内容を保持する。比較は初期状態の手本から作る。
    if (id === lessonId && !transform && !showExample) {
      setView('editor')
      return
    }
    const question = transform
      ? '現在の教材には未保存の変更があります。破棄して手本とモジュールの比較を開きますか？'
      : '現在の教材には未保存の変更があります。破棄して別の教材を開きますか？'
    if (doc.dirty && !window.confirm(question)) return

    // 読み込みが成功するまで、現在の教材を置き換えない。
    const opened = await doc.navigate({ type: 'lesson', id, transform }, false)
    if (opened) {
      setLessonId(id)
      setShowExample(Boolean(transform))
      setView('editor')
    }
  }, [doc, lessonId, showExample])

  // 教材への直接リンクが指定されている場合に、準備完了後にその教材を開く。
  useEffect(() => {
    if (!active || !doc.ready || doc.busy || !pendingInitialLesson.current) return
    const id = pendingInitialLesson.current
    pendingInitialLesson.current = null
    void openLesson(id)
  }, [active, doc.ready, doc.busy, openLesson])

  if (!active) return null

  // 実行状態と通信状態を確認し、学習画面から作業画面へ切り替える。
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
              {example && (showExample ? (
                <small>{example.description}</small>
              ) : (
                <button type="button" className="sidebar-node-button" disabled={doc.running || doc.busy}
                  onClick={() => void openLesson(example.lessonId, exampleTransform(example))}>
                  モジュール化の例を見る
                </button>
              ))}
              <WorkSidebar showModules={false} />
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
        {editing ? <WorkCanvas /> : (
          <LearningCatalog onOpenLesson={(id, transform) => void openLesson(id, transform)} />
        )}
      </div>
    </>
  )
}
