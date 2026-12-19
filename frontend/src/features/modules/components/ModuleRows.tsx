// モジュール一覧の管理
import { useId, useRef } from 'react'
import type { ListModulesResponseType } from '@/shared/types/api.db.types'

export type Row = ListModulesResponseType['items'][number]

export type ModuleAction = 'edit' | 'visibility' | 'delete'

type Props = {
    rows: Row[]
    onAdd?: (row: Row) => void
    onDetail?: (row: Row) => void
    onManage?: (row: Row, action: ModuleAction) => void
}

// ポップオーバーを最前面に出し、一覧の末尾でもメニューが切れないようにする。
function Actions({ row, onManage }: { row: Row; onManage: NonNullable<Props['onManage']> }) {
    const id = useId()
    const menu = useRef<HTMLDivElement>(null)

    // 操作メニューを閉じて、選択されたモジュール操作を実行する。
    function act(action: ModuleAction) {
        menu.current?.hidePopover()
        onManage(row, action)
    }

    return <>
        <button type="button" className="mod-more" aria-label={row.title + 'の操作'}
            popoverTarget={id} onClick={(e) => {
                const box = e.currentTarget.getBoundingClientRect()
                const panel = menu.current
                if (!panel) return
                panel.style.right = Math.max(8, window.innerWidth - box.right) + 'px'
                const below = window.innerHeight - box.bottom >= 215
                panel.style.top = below ? box.bottom + 4 + 'px' : 'auto'
                panel.style.bottom = below ? 'auto' : window.innerHeight - box.top + 4 + 'px'
            }}>…</button>
        <div popover="auto" id={id} className="mod-actions" ref={menu}>
            <strong>{row.title}</strong>
            <button type="button" onClick={() => act('edit')}>編集</button>
            <button type="button" onClick={() => act('visibility')}>
                {row.visibility === 'private' ? '公開する' : '非公開に戻す'}
            </button>
            <button type="button" className="mod-delete" onClick={() => act('delete')}>削除</button>
        </div>
    </>
}

// モジュールの一覧と追加・管理操作を表示する。
export default function ModuleRows({ rows, onAdd, onDetail, onManage }: Props) {
    return <div className="mod-list" onScroll={(e) => {
        e.currentTarget.querySelector<HTMLElement>(':popover-open')?.hidePopover()
    }}>
        {rows.map((row) => (
            <div className="mod-entry" key={row.id}>
                {onAdd && <button type="button" className="mod-add" onClick={() => onAdd(row)}
                    aria-label={row.title + (onDetail ? 'をワークスペースに追加' : 'を手順に追加')}>＋</button>}
                <button type="button" className="mod-name" onClick={() => (onDetail ?? onAdd)?.(row)}>
                    <span>{row.title}</span>
                    <small>{row.visibility === 'public' ? '公開中' : '非公開'}</small>
                </button>
                {onManage && <Actions row={row} onManage={onManage} />}
            </div>
        ))}
    </div>
}
