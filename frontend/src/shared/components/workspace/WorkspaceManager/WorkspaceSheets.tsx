// 下部のワークスペース切り替えシートと横スクロールを表示する。
import { useLayoutEffect, useRef } from 'react'

export type Sheet = { id: string; title: string }

type Props = {
  sheets: Sheet[]
  active: string
  dirty: boolean
  running: boolean
  select: (id: string) => void
  create: () => void
  more: boolean
  next: () => void
}

// 並び順だけを保持する。選択状態・名前・未保存印は左上と同じ情報から描画する。
export default function WorkspaceSheets(props: Props) {
  const { sheets, active, select, dirty, running } = props
  const rail = useRef<HTMLDivElement>(null)
  const selected = useRef<HTMLButtonElement>(null)
  // 下部シートのスクロール領域を指定量だけ横へ移動する。
  const move = (by: number) => rail.current?.scrollBy({ left: by, behavior: 'smooth' })
  // 選択中のシートが横スクロール領域内で見えるようにする。
  useLayoutEffect(() => {
    selected.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [active, sheets.length])

  return (
    <nav className="sheets" aria-label="ワークスペースのシート">
      <button type="button" title="左へスクロール" onClick={() => move(-320)}>‹</button>
      <button type="button" title="右へスクロール" onClick={() => move(320)}>›</button>
      <div className="sheet-track" ref={rail} onWheel={(event) => {
        if (rail.current && !event.deltaX && !event.ctrlKey) rail.current.scrollLeft += event.deltaY
      }}>
        {sheets.map((s) => (
          <button type="button" key={s.id} ref={s.id === active ? selected : null}
            aria-current={s.id === active ? 'page' : undefined} title={s.title}
            disabled={running && s.id !== active} onClick={() => select(s.id)}>
            {s.id === active && dirty && <i className="ws-dot" aria-label="未保存" />}
            <span>{s.title}</span>
          </button>
        ))}
        {props.more && <button type="button" onClick={props.next}>さらに表示</button>}
      </div>
      <button type="button" className="sheet-plus" title="新規ワークスペース"
        disabled={running} onClick={props.create}>＋</button>
    </nav>
  )
}
