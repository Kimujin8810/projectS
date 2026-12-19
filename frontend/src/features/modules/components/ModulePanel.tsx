import type { ReactNode } from 'react'
import { useEffect, useRef, useState } from 'react'
import type { GetModuleResponseType, ListModulesResponseType } from '@/shared/types/api.db.types'
import type { Definition, ModuleSource } from '@/shared/types/module.types'
import { buildDefinition, operation, parameterSpec, parseDefinition } from '@/shared/services/modules/definition'
import { moduleRepository } from '../services/repository'
import type { ModuleRepository } from '../services/repository'
import '../styles/modules.css'

type Props = {
    read: () => ModuleSource
    onUse?: (item: GetModuleResponseType) => void
    initialTitle?: string
    mode?: 'work' | 'lesson'
    lessonAction?: ReactNode
    repository?: ModuleRepository
    disabled?: boolean
}
type Scope = 'mine' | 'public'
type Detail = GetModuleResponseType & Definition
type Draft = { definition: Definition; targets: string[]; previous?: GetModuleResponseType }

function Steps({ definition }: { definition: Definition }) {
    return <p className="mod-steps">{definition.graph.nodes.map((n) =>
        operation(n.type).label).join(' → ')}</p>
}

// 固定項目は読み取り専用で表示し、変更候補には戻さない。
function FixedParameters({ definition }: { definition: Definition }) {
    const editable = new Set(definition.interface.parameters.map((p) => p.target))
    const fixed = definition.graph.nodes.flatMap((node) => {
        const op = operation(node.type)
        return Object.entries(node.params)
            .filter(([key]) => !editable.has(node.id + '.' + key))
            .map(([key, value]) => (
                <small key={node.id + '.' + key}>
                    {node.id} {op.label}・{op.params[key].label}（固定値 {value}）
                </small>
            ))
    })
    if (!fixed.length) return null
    return <>
        <strong>元のモジュールで固定された設定</strong>
        {fixed}
        <small>登録後に元のモジュールを変更しても、この値は変わりません。</small>
    </>
}

// 共通の登録画面。教材やキャンバスの状態は「登録」時に一度だけ読み取る。
export default function ModulePanel({
    read, onUse, initialTitle = '', mode = 'work', lessonAction, repository = moduleRepository, disabled,
}: Props) {
    const isLesson = mode === 'lesson'
    const dialog = useRef<HTMLDialogElement>(null)
    const [scope, setScope] = useState<Scope>('mine')
    const [rows, setRows] = useState<ListModulesResponseType['items']>([])
    const [cursor, setCursor] = useState<string | null>(null)
    const [item, setItem] = useState<Detail>()
    const [draft, setDraft] = useState<Draft>()
    const [title, setTitle] = useState('')
    const [description, setDescription] = useState('')
    const [search, setSearch] = useState('')
    const [message, setMessage] = useState('')
    const [notice, setNotice] = useState('')
    const [busy, setBusy] = useState(false)
    const lock = useRef(false)

    useEffect(() => {
        if (disabled) dialog.current?.close()
    }, [disabled])

    function reset() {
        setNotice('')
        setItem(undefined)
        setDraft(undefined)
        setMessage('')
    }

    async function run(task: () => Promise<void>) {
        if (lock.current || disabled) return
        setMessage('')
        lock.current = true
        setBusy(true)
        try {
            await task()
        } catch (e) {
            setMessage(e instanceof Error && !['API request failed', 'Failed to fetch'].includes(e.message)
                ? e.message : '通信または更新に失敗しました。一覧を再取得し、変更の競合や接続を確認してください。')
        } finally {
            lock.current = false
            setBusy(false)
        }
    }

    async function load(nextScope: Scope, after?: string) {
        const page = await repository.list({ scope: nextScope, limit: 20, cursor: after })
        setScope(nextScope)
        setRows((old) => after ? [...new Map([...old, ...page.items].map((row) => [row.id, row])).values()] : page.items)
        setCursor(page.nextCursor ?? null)
        if (!after) setSearch('')
    }

    function browse() {
        reset()
        setRows([])
        setCursor(null)
        setScope('mine')
        dialog.current?.showModal()
        void run(() => load('mine'))
    }

    function edit(data: Detail) {
        setTitle(data.title)
        setDescription(data.description)
        setItem(data)
        setDraft(undefined)
    }

    // 新規作成と、既存モジュールの構成差し替えで同じ選択検証を使う。
    function begin(previous?: GetModuleResponseType) {
        if (!previous) {
            setRows([])
            setCursor(null)
            setScope('mine')
            reset()
            dialog.current?.showModal()
        }
        setMessage('')
        try {
            const source = read()
            if (!isLesson && source.selectedIds && !source.nodes.some((node) =>
                node.type !== 'imageInput' && source.selectedIds?.includes(node.id))) {
                throw new Error('モジュール化したい処理をすべて選択してください。Ctrl（Mac は ⌘）を押しながら各処理の名前をクリックするか、Shift を押しながら空白部分をドラッグして囲みます。画像入力は不要です。')
            }
            const definition = buildDefinition(source)
            setDraft({ definition, targets: definition.interface.parameters.map((p) => p.target), previous })
            setTitle(previous?.title ?? initialTitle.slice(0, 200))
            setDescription(previous?.description ?? '')
        } catch (e) {
            setMessage(e instanceof Error ? e.message : '対象を確認してください。')
            // 選択が不正な場合は使い方だけを表示し、一覧 API を呼ばない。
            if (!previous) setNotice(isLesson ? '教材を確認してください' : '処理の選択方法')
        }
    }

    async function finish(text: string) {
        reset()
        setRows([])
        setCursor(null)
        setMessage(text)
        if (isLesson) {
            setNotice('登録しました')
            setMessage('作業画面の「自作モジュール」から使用できます。')
            return
        }
        try { await load('mine') } catch { setMessage(text + ' 一覧の再取得に失敗しました。') }
    }

    async function save() {
        if (!draft || !title.trim()) return
        const { definition, targets, previous } = draft
        const request = {
            title: title.trim(), description, graph: definition.graph,
            interface: {
                ...definition.interface,
                parameters: definition.interface.parameters.filter((p) => targets.includes(p.target)),
            },
        }
        if (previous) {
            if (!window.confirm('登録済みの定義を置き換えます。配置済みのモジュールには影響しません。')) return
            await repository.update(previous.id, { ...request, revision: previous.revision })
            await finish('構成を更新しました。')
        } else {
            await repository.create(request)
            await finish('非公開で登録しました。')
        }
    }

    const fields = <>
        <label>モジュール名<input value={title} maxLength={200} placeholder="例　白黒化"
            onChange={(e) => setTitle(e.target.value)} /></label>
        <label>説明<textarea value={description} maxLength={2000} rows={2}
            onChange={(e) => setDescription(e.target.value)} /></label>
    </>
    const visible = rows.filter((row) => row.title.toLowerCase().includes(search.trim().toLowerCase()))
    return (
        <section className="mod-tools" aria-label={isLesson ? initialTitle + 'のモジュール操作' : '自作モジュール'}>
            {!isLesson && <strong>自作モジュール</strong>}
            <div className="mod-bar">
                <button type="button" disabled={disabled || busy} onClick={() => begin()}>{isLesson ? '教材から登録' : '選択から登録'}</button>
                {isLesson ? lessonAction : (
                    <button type="button" disabled={disabled || busy} onClick={browse}>一覧を開く</button>
                )}
            </div>
            <dialog ref={dialog} aria-label="自作モジュール" onCancel={(e) => { if (busy) e.preventDefault() }}>
                <div className="mod-bar">
                    <strong>{notice || (draft || isLesson ? '処理を登録' : item ? item.title : 'モジュール一覧')}</strong>
                    <button type="button" disabled={busy} onClick={() => dialog.current?.close()}>閉じる</button>
                </div>
                {message && <p role="status">{message}</p>}
                {busy && <p role="status">処理中…</p>}
                {!notice && (!isLesson || draft) && <fieldset disabled={busy || disabled}>
                    {draft ? <>
                        <Steps definition={draft.definition} />
                        <p>先頭に画像を入力し、最後の処理結果を出力します。画像自体は登録しません。</p>
                        {fields}
                        <FixedParameters definition={draft.definition} />
                        <strong>配置後に変更できる設定</strong>
                        {!draft.definition.interface.parameters.length && <small>変更できる設定はありません。</small>}
                        {draft.definition.interface.parameters.map((p) =>
                            <label key={p.id} className="mod-check">
                                <input type="checkbox" checked={draft.targets.includes(p.target)}
                                    onChange={(e) => setDraft({
                                        ...draft, targets: e.target.checked
                                            ? [...draft.targets, p.target] : draft.targets.filter((x) => x !== p.target)
                                    })} />
                                {parameterSpec(draft.definition, p).label}（初期値 {p.default}）
                            </label>)}
                        {draft.definition.interface.parameters.length > 0 &&
                            <small>チェックを外すと現在値で固定します。</small>}
                        <button className="mod-primary" type="button" disabled={!title.trim()} onClick={() => void run(save)}>
                            {draft.previous ? 'この構成で更新' : '非公開で登録'}
                        </button>
                    </> : item ? <>
                        <Steps definition={item} />
                        <small>{item.visibility === 'public' ? '公開中' : '非公開'}</small>
                        {item.interface.parameters.map((p) =>
                            <small key={p.id}>{parameterSpec(item, p).label}（初期値 {p.default}）</small>)}
                        {onUse && item.visibility === 'private' &&
                            <small>追加先を公開すると、このモジュールの内部定義も閲覧できます。</small>}
                        {onUse && <button type="button" className="mod-primary" onClick={() => void run(async () => {
                            onUse(item)
                            dialog.current?.close()
                        })}>ワークスペースに追加</button>}
                        {scope === 'mine' ? <>
                            {fields}
                            <button type="button" disabled={!title.trim()} onClick={() => void run(async () => {
                                await repository.update(item.id, { title: title.trim(), description, revision: item.revision })
                                await finish('名前と説明を更新しました。')
                            })}>名前と説明を保存</button>
                            <button type="button" onClick={() => begin(item)}>
                                現在の選択範囲で構成を差し替える
                            </button>
                            <div className="mod-bar">
                                <button type="button" onClick={() => void run(async () => {
                                    const publish = item.visibility === 'private'
                                    if (!window.confirm(publish ? '保存済みの名前・説明・内部構成を公開しますか？'
                                        : '非公開に戻しますか？ 取得済みのコピーは残ります。')) return
                                    await repository.update(item.id, {
                                        visibility: publish ? 'public' : 'private', revision: item.revision,
                                    })
                                    await finish('公開範囲を変更しました。')
                                })}>{item.visibility === 'private' ? '公開する' : '非公開に戻す'}</button>
                                <button type="button" className="mod-delete" onClick={() => void run(async () => {
                                    if (!window.confirm('「' + item.title + '」を削除しますか？ 配置済みの定義は残ります。')) return
                                    await repository.remove(item.id)
                                    await finish('削除しました。')
                                })}>削除</button>
                            </div>
                        </> : <>
                            <p>{item.description}</p>
                            <button type="button" onClick={() => void run(async () => {
                                await repository.create({
                                    title: (item.title + '（コピー）').slice(0, 200),
                                    description: item.description, ...parseDefinition(item),
                                })
                                await finish('自分の一覧にコピーしました。')
                            })}>非公開のコピーを作る</button>
                        </>}
                    </> : <>
                        <div className="mod-bar">
                            <button type="button" aria-pressed={scope === 'mine'}
                                onClick={() => void run(() => load('mine'))}>自分の一覧</button>
                            <button type="button" aria-pressed={scope === 'public'}
                                onClick={() => void run(() => load('public'))}>公開一覧</button>
                        </div>
                        <input aria-label="モジュール名で検索" placeholder="取得済みの名前で検索" value={search}
                            onChange={(e) => setSearch(e.target.value)} />
                        <div className="mod-list">
                            {visible.map((row) =>
                                <button key={row.id} type="button" onClick={() => void run(async () => {
                                    const detail = await repository.get(row.id)
                                    if (detail.id !== row.id || (scope === 'public' && detail.visibility !== 'public')) {
                                        throw new Error('一覧を再取得してください。')
                                    }
                                    edit({ ...detail, ...parseDefinition(detail) })
                                })}>{row.title}　{row.visibility === 'public' ? '公開中' : '非公開'}</button>)}
                            {!visible.length && !busy && <small>該当するモジュールはありません。</small>}
                        </div>
                        {cursor && <button type="button" onClick={() => void run(() => load(scope, cursor))}>さらに表示</button>}
                    </>}
                    {!isLesson && (item || draft) && <button type="button" onClick={() => {
                        reset()
                        void run(() => load(scope))
                    }}>一覧に戻る</button>}
                </fieldset>}
            </dialog>
        </section>
    )
}