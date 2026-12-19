// 新規作成・切り替え時の確認ダイアログを表示する。
import { useEffect, useRef, useState } from 'react'
import { useDocument } from '@/shared/contexts/WorkspaceDocumentContext'
import type { WorkspaceRow } from '@/shared/hooks/workspace/useWorkspaceList'
import type { Navigation } from '@/shared/types/workspace.types'

export type Question =
  | { type: 'create' }
  | { type: 'switch'; to: Navigation }
  | { type: 'delete' | 'share'; row: WorkspaceRow }

// 新規の作成と移動では、未保存なら保存するか、破棄するかを明示的に選ぶ。
export default function WorkspaceDialog({ question: q, close }: { question: Question; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const doc = useDocument()
  const [name, setName] = useState('')
  // 確認ダイアログを開き、画面の破棄時に閉じる。
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])

  // 選択された保存・破棄の条件で新規作成または移動を行う。
  const answer = (save = false) => {
    if (q.type === 'create' && !name.trim()) return
    close()
    if (q.type === 'create') void doc.createNamed(name.trim(), save)
    if (q.type === 'switch') void doc.navigate(q.to, save)
    if (q.type === 'delete') void doc.remove(q.row.id)
    if (q.type === 'share') {
      const next = q.row.visibility === 'public' ? 'private' : 'public'
      void doc.changeVisibility(next, q.row)
    }
  }
  const create = q.type === 'create'
  const invalid = create && !name.trim()
  return (
    <dialog className="ws-dialog" ref={ref} aria-labelledby="ws-title" onCancel={close}>
      {(q.type === 'switch' || create) && <>
        <h3 id="ws-title">{create ? '新規ワークスペース' : '変更を保存してから進みますか？'}</h3>
        {create && <label>ワークスペース名
          <input value={name} placeholder="例　道路の白線検出" maxLength={200}
            onChange={(e) => setName(e.target.value)} />
        </label>}
        {create && <p>作成すると、空のシートを非公開で登録します。</p>}
        {doc.dirty ? <>
          <p>今の作業には未保存の変更があります。入力画像は DB に保存されません。</p>
          <button type="button" disabled={invalid} onClick={() => answer(true)}>
            {create ? '保存して作成' : '保存して進む'}</button>
          <button type="button" disabled={invalid} onClick={() => answer(false)}>
            {create ? '保存せずに作成' : '保存せずに進む'}</button>
        </> : <button type="button" disabled={invalid} onClick={() => answer(false)}>作成</button>}
      </>}
      {q.type === 'delete' && <>
        <h3 id="ws-title">「{q.row.title}」を削除しますか？</h3>
        <p>シートと保存済みデータを削除します。この操作は元に戻せません。</p>
        <button type="button" className="ws-danger" onClick={() => answer()}>削除する</button>
      </>}
      {q.type === 'share' && <>
        <h3 id="ws-title">「{q.row.title}」を{q.row.visibility === 'public' ? '非公開に戻す' : '公開する'}</h3>
        <p>{q.row.visibility === 'public' ? '取得済みのコピーは削除されません。'
          : '名前・説明・処理構成と今後の保存内容を公開します。非公開モジュールも埋め込んだ内部定義は閲覧できます。入力画像は含みません。'}</p>
        <button type="button" onClick={() => answer()}>変更する</button>
      </>}
      <button type="button" onClick={close}>キャンセル</button>
    </dialog>
  )
}
