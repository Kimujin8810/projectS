// ワークスペース関連のUIを統括
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { FaSave } from "react-icons/fa";
import { FaPencil } from "react-icons/fa6";
import { MdLaptopChromebook } from "react-icons/md";
import { useDocument } from '@/shared/contexts/WorkspaceDocumentContext'
import { useWorkspaceList } from '@/shared/hooks/workspace/useWorkspaceList'
import type { WorkspaceRow } from '@/shared/hooks/workspace/useWorkspaceList'
import type { Navigation } from '@/shared/types/workspace.types'
import WorkspaceShare from '../WorkspaceShare/WorkspaceShare'
import WorkspaceList from './WorkspaceList'
import WorkspaceSheets from './WorkspaceSheets'
import WorkspaceDialog from './WorkspaceDialog'
import type { Question } from './WorkspaceDialog'
import '@/shared/styles/workspace-manager.css'

type Menu = { row: WorkspaceRow; left: number; top: number }

// 保存・一覧・切り替え・新規作成・下部シートなどの管理UIを統括する。
export default function WorkspaceManager({ title, children }: { title: string; children: ReactNode }) {
  const doc = useDocument()
  const [editing, setEditing] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [mine, setMine] = useState(true)
  const [menu, setMenu] = useState<Menu | null>(null)
  const [question, setQuestion] = useState<Question | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const selector = useRef<HTMLButtonElement>(null)
  const [top, setTop] = useState(96)
  const personal = useWorkspaceList('mine', doc.version, doc.ready)
  const shared = useWorkspaceList('public', doc.version, doc.ready && expanded && !mine)
  const list = mine ? personal : shared
  const active = doc.target?.id ?? ''
  const label = title.trim() || '無題のワークスペース'

  // 左側は更新順、シートは初回の並びを保つ。保存による更新日時の変更でシートを移動させない。
  const [order, setOrder] = useState<string[]>([])
  // 取得したワークスペースIDをシートの順序に追加し、既存の順序を保つ。
  useEffect(() => {
    setOrder((old) => [...new Set([...old, ...personal.items.map((r) => r.id), ...(active ? [active] : [])])])
  }, [personal.items, active])
  const names = new Map(personal.items.map((r) => [r.id, r.title]))
  names.set(active, label)
  const sheets = [...new Set([...order, ...names.keys()])]
    .filter((id) => names.has(id)).map((id) => ({ id, title: names.get(id)! }))
  const rows = list.items.map((row) =>
    mine && row.id === active && doc.target ? { ...row, ...doc.target, title: label } : row)

  // ワークスペース一覧と行の操作メニューを閉じる。
  const hide = () => { setExpanded(false); setMenu(null) }
  // 一覧パネルが開いている間だけ外側クリックとEscapeキーの監視を行う。
  useEffect(() => {
    if (!expanded) return
    // 一覧や行の操作メニューの外側をクリックした場合に閉じる。
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) hide()
      else if (!(e.target as Element).closest('.myws-actions,.myws-more')) setMenu(null)
    }
    // Escapeキーで操作メニューまたは一覧を閉じる。
    const escape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (menu) setMenu(null)
      else { hide(); selector.current?.focus() }
    }
    window.addEventListener('pointerdown', outside)
    window.addEventListener('keydown', escape)
    window.addEventListener('resize', hide)
    return () => {
      window.removeEventListener('pointerdown', outside)
      window.removeEventListener('keydown', escape)
      window.removeEventListener('resize', hide)
    }
  }, [expanded, menu])

  // ワークスペースの選択パネルを開閉し、表示位置と初期状態を設定する。
  const toggle = () => {
    if (expanded) return hide()
    setTop(Math.min((selector.current?.getBoundingClientRect().bottom ?? 92) + 5, 102))
    setMine(true)
    setEditing(false)
    setExpanded(true)
  }
  // 編集中の操作を閉じ、確認ダイアログの内容を設定する。
  function ask(q: Question) {
    hide()
    setEditing(false)
    setQuestion(q)
  }
  // 新規作成用の確認ダイアログを開く。
  const create = () => ask({ type: 'create' })

  // 両方の入り口から同じ移動処理に通す。選択中の ID を各コンポーネントには保持しない。
  function open(to: Navigation) {
    hide()
    if (doc.running || (to.type === 'open' && !to.copy && to.id === active)) return
    setEditing(false)
    if (doc.dirty) ask({ type: 'switch', to })
    else void doc.navigate(to, false)
  }
  // 選択行の操作メニューを開閉し、表示位置を計算する。
  function actions(row: WorkspaceRow, el: HTMLElement) {
    const rect = el.getBoundingClientRect()
    setMenu(menu?.row.id === row.id ? null : {
      row, left: Math.max(8, Math.min(rect.right + 14, window.innerWidth - 247)),
      top: Math.max(8, Math.min(rect.top - 6, window.innerHeight - 295)),
    })
  }
  const currentDirty = doc.dirty && menu?.row.id === active

  return (
    <div className="ws-hub" ref={root}>
      <div className="ws-heading">
        <strong className="workspace-info-heading"><MdLaptopChromebook /> ワークスペース情報</strong>
        <button type="button" title="新規ワークスペース" disabled={doc.running} onClick={create}>新規作成</button>
      </div>
      <div className="ws-picker">
        <button ref={selector} type="button" aria-expanded={expanded} onClick={toggle}
          title={label}><span>{label}</span><b aria-hidden="true">⌄</b></button>
        <button type="button" title="ワークスペースの編集" aria-expanded={editing} onClick={() => { hide(); setEditing(!editing) }}>
          <FaPencil size={16}/>
        </button>
      </div>
      {editing && <div className="ws-edit">{children}
        <button type="button" onClick={() => void doc.save(true)}>別の非公開コピーを保存</button>
        <button type="button" disabled={doc.running} onClick={() => open({ type: 'reload' })}>DB から再読み込み</button>
      </div>}
      <div className="ws-status">
        <span><i className={'ws-dot' + (doc.dirty ? '' : ' clean')} />
          {doc.dirty ? '未保存の変更' : doc.target ? '保存済み' : '新規'}
          {doc.target?.visibility === 'public' && ' ・ 公開中'}</span>
        <button type="button" title="保存" onClick={() => void doc.save()}><FaSave /></button>
      </div>
      {doc.running && <small>切り替えには実行を停止してください。</small>}
      {doc.warning && <small role="alert">{doc.warning}</small>}
      {doc.message && <small role="status">{doc.message}</small>}
      {expanded && (
        <section className="myws-panel" style={{ top, maxHeight: 'calc(100dvh - ' + (top + 55) + 'px)' }}
          aria-label="ワークスペース一覧">
          <div className="myws-heading">
            <button type="button" aria-pressed={mine} onClick={() => setMine(true)}>マイワークスペース</button>
            <button type="button" aria-pressed={!mine} onClick={() => setMine(false)}>公開一覧</button>
            <small>更新順</small>
          </div>
          <div className="myws-scroll" onScroll={() => setMenu(null)}>
            {mine && !active && <button className="myws-draft" type="button" onClick={hide}>
              {label}　（下書き・使用中）</button>}
            <WorkspaceList active={active} rows={rows} mine={mine} running={doc.running}
              open={(id) => open({ type: 'open', id, copy: !mine })} menuId={menu?.row.id} menu={actions} />
            {!list.loading && !list.error && !rows.length && <p>保存済みの作業はありません。</p>}
            {list.loading && <small>取得中…</small>}
            {list.error && <button type="button" onClick={list.refresh}>{list.error} 再試行</button>}
            {list.more && !list.loading && <button type="button" onClick={list.next}>さらに表示</button>}
          </div>
          <button type="button" className="myws-add" onClick={create} disabled={doc.running}>＋　新規ワークスペース</button>
        </section>
      )}
      {menu && <div className="myws-actions" style={{ top: menu.top, left: menu.left }}>
        <strong>{menu.row.title}</strong>
        <button type="button" disabled={currentDirty && menu.row.visibility === 'private'}
          onClick={() => ask({ type: 'share', row: menu.row })}>
          {menu.row.visibility === 'private' ? '公開する' : '非公開に戻す'}
        </button>
        {menu.row.visibility === 'public'
          ? <WorkspaceShare key={menu.row.id} id={menu.row.id} />
          : <small>{currentDirty ? '保存後に公開できます。' : '公開後に共有リンクを作成できます。'}</small>}
        <button type="button" className="ws-danger" disabled={doc.running || currentDirty}
          onClick={() => ask({ type: 'delete', row: menu.row })}>削除</button>
        {currentDirty && <small>削除するには保存または切り替えが必要です。</small>}
      </div>}
      <WorkspaceSheets sheets={sheets} active={active} dirty={doc.dirty} running={doc.running}
        create={create} select={(id) => open({ type: 'open', id, copy: false })}
        more={personal.more} next={personal.next} />
      {question && <WorkspaceDialog question={question} close={() => setQuestion(null)} />}
    </div>
  )
}
