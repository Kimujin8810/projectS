// モジュールに組み込む処理の選択および実行順序の編集
import type { ReactNode } from 'react'
import catalog from '@/shared/config/operations.json'
import type { Part } from '../services/compose'

type Props = {
    parts: Part[]
    onChange: (next: Part[]) => void
    onNext: () => void
    children: ReactNode
}

// 現行のモジュール定義が扱える1入力・1出力の処理だけを候補にする。
const operations = catalog.operations.filter((op) =>
    op.inputs.length === 1 && op.inputs[0].required && op.inputs[0].id === 'input' &&
    op.outputs.length === 1 && op.outputs[0].id === 'image')

// 検索文字列に一致している標準画像処理の追加ボタンを表示する。
export function OperationList({ search, onAdd }: { search: string; onAdd: (part: Part) => void }) {
    const visible = operations.filter((op) => op.label.toLowerCase().includes(search.trim().toLowerCase()))
    return <div className="mod-list">
        {visible.map(({ type, label }) => (
            <button key={type} type="button" onClick={() => onAdd({ kind: 'operation', type, label })}>
                <span aria-hidden="true">＋　</span>{label}
            </button>
        ))}
        {!visible.length && <small>該当する処理はありません。</small>}
    </div>
}

// モジュールに含める処理の選択・並び替え・削除と次画面への操作を表示する。
export default function ModuleComposer({ parts, onChange, onNext, children }: Props) {
    // 指定した処理を前後に移動し、手順の順序を更新する。
    function move(index: number, offset: number) {
        const next = [...parts]
        const [part] = next.splice(index, 1)
        next.splice(index + offset, 0, part)
        onChange(next)
    }

    return <>
        <p>使う順に処理を追加してください。同じ処理を複数回使えます。</p>
        <div className="mod-compose">
            <div className="mod-candidates">{children}</div>
            <div className="mod-sequence">
                <strong aria-live="polite">処理順（{parts.length}件）</strong>
                {!parts.length && <p>「＋」で追加した処理がここに並びます。</p>}
                <ol className="mod-list">
                    {parts.map((part, i) => (
                        <li key={i} className="mod-entry">
                            <span>{i + 1}. {part.kind === 'module' ? '◆ ' : ''}{part.label}</span>
                            <button type="button" aria-label={i + 1 + '番目を上へ'} disabled={i === 0}
                                onClick={() => move(i, -1)}>↑</button>
                            <button type="button" aria-label={i + 1 + '番目を下へ'} disabled={i === parts.length - 1}
                                onClick={() => move(i, 1)}>↓</button>
                            <button type="button" aria-label={i + 1 + '番目を外す'}
                                onClick={() => onChange(parts.filter((_, j) => j !== i))}>×</button>
                        </li>
                    ))}
                </ol>
                <small>◆ は保存済みのモジュールです。登録時に内部の処理を取り込みます。</small>
                <button type="button" className="mod-primary" disabled={!parts.length}
                    onClick={onNext}>名前・設定へ進む</button>
            </div>
        </div>
    </>
}
