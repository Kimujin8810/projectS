// マイワークスペースと公開ワークスペースの一覧を表示する。
import type { WorkspaceRow } from '@/shared/hooks/workspace/useWorkspaceList'
import { FaRegCopy } from "react-icons/fa";

type Props = {
  rows: WorkspaceRow[]
  active: string
  menuId?: string
  mine: boolean
  running: boolean
  open: (id: string) => void
  menu: (row: WorkspaceRow, anchor: HTMLElement) => void
}

// 自分または公開中のワークスペースの行と操作ボタンを表示する。
export default function WorkspaceList({ rows, active, menuId, mine, running, open, menu }: Props) {
  // 4 行半を見せ、5 件目からこの領域だけをスクロールする。
  return (
    <div className="myws-rows" tabIndex={0} aria-label={mine ? '自分のワークスペース' : '公開中のワークスペース'}>
      {rows.map((row) => {
        const current = mine && active === row.id
        return (
          <div className="myws-row" data-selected={current} key={row.id}>
            <button type="button" className="myws-open" disabled={running && !current}
              onClick={() => open(row.id)}>
              <strong title={row.title}>{row.title}</strong>
              <small>{new Date(row.updatedAt).toLocaleString('ja-JP', {
                month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit',
              })}　{row.visibility === 'public' ? '公開中' : '非公開'}</small>
            </button>
            {current && <small>使用中</small>}
            {mine ? (
              <button type="button" aria-label={row.title + ' の操作'} className="myws-more"
                aria-expanded={menuId === row.id} onClick={(e) => menu(row, e.currentTarget)}>…</button>
            ) : <button type="button" title="コピー" disabled={running} onClick={() => open(row.id)}>
              <FaRegCopy size={20} />
            </button>}
          </div>
        )
      })}
    </div>
  )
}
