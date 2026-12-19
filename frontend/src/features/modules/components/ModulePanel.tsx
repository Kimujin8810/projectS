// モジュールパネル
import type { ReactNode } from 'react'
import { useEffect, useRef, useState } from 'react'
import type { GetModuleResponseType, ListModulesResponseType } from '@/shared/types/api.db.types'
import type { Definition, ModuleSource } from '@/shared/types/module.types'
import { buildDefinition, operation, parameterSpec, parseDefinition } from '@/shared/services/modules/definition'
import { moduleRepository } from '../services/repository'
import type { ModuleRepository } from '../services/repository'
import { checkedTargets, compose, rememberChecks, restoreParts } from '../services/compose'
import type { Part } from '../services/compose'
import ModuleComposer, { OperationList } from './ModuleComposer'
import ModuleRows from './ModuleRows'
import type { ModuleAction, Row } from './ModuleRows'
import { LuBlocks } from 'react-icons/lu'
import '../styles/modules.css'
import '../styles/module-picker.css'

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

// モジュールの内部処理名を実行順に表示する。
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
    const [editing, setEditing] = useState<Detail>()
    const [parts, setParts] = useState<Part[]>()
    const [standard, setStandard] = useState(false)
    const composing = parts !== undefined && !draft

    // 操作が無効になったときにモジュール管理ダイアログを閉じる。
    useEffect(() => {
        if (disabled) dialog.current?.close()
    }, [disabled])

    // モジュールの閲覧・作成・編集に関する一時状態を初期化する。
    function reset() {
        setNotice('')
        setEditing(undefined)
        setParts(undefined)
        setStandard(false)
        setSearch('')
        setItem(undefined)
        setDraft(undefined)
        setMessage('')
    }

    // 通信処理を直列化し、実行中の状態とエラーを管理する。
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

    // 指定した公開範囲の一覧を取得し、追加取得時は重複を除いて結合する。
    async function load(nextScope: Scope, after?: string) {
        const page = await repository.list({ scope: nextScope, limit: 20, cursor: after })
        setStandard(false)
        setScope(nextScope)
        setRows((old) => after ? [...new Map([...old, ...page.items].map((row) => [row.id, row])).values()] : page.items)
        setCursor(page.nextCursor ?? null)
        if (!after) setSearch('')
    }

    // モジュール一覧のダイアログを開いて自分のモジュールを取得する。
    function browse() {
        reset()
        setRows([])
        setCursor(null)
        setScope('mine')
        dialog.current?.showModal()
        void run(() => load('mine'))
    }

    // 取得済みモジュールの名称・説明・詳細を表示用の状態に設定する。
    function showDetail(data: Detail) {
        setTitle(data.title)
        setDescription(data.description)
        setItem(data)
        setDraft(undefined)
    }

    // 一覧は概要のみ。配置・詳細表示・再登録のときだけ定義を取得する。
    async function detail(row: Row): Promise<Detail> {
        const data = await repository.get(row.id)
        if (data.id !== row.id || data.revision !== row.revision ||
            (scope === 'public' && data.visibility !== 'public')) {
            throw new Error('モジュールが変更されています。一覧を再取得してください。')
        }
        return { ...data, ...parseDefinition(data) }
    }

    // 選択したモジュールを構成中の手順またはキャンバスへ追加する。
    function add(row: Row) {
        void run(async () => {
            const data = await detail(row)
            if (!dialog.current?.open) return
            if (composing) {
                setParts([...parts, { kind: 'module', label: data.title, definition: data }])
            } else if (onUse) {
                onUse(data)
                dialog.current.close()
            }
        })
    }

    // 自分のモジュールの編集・削除・公開範囲の変更を行う。
    function manage(row: Row, action: ModuleAction) {
        if (scope !== 'mine' || composing) return
        void run(async () => {
            // 編集はキャンバスの選択状態を参照せず、保存済みの構成から開始する。
            if (action === 'edit') {
                const data = await detail(row)
                if (!dialog.current?.open) return
                const savedParts = restoreParts(data)
                setEditing(data)
                setParts(savedParts)
                setStandard(true)
                setSearch('')
                setTitle(data.title)
                setDescription(data.description)
                return
            }
            if (action === 'delete') {
                if (!window.confirm('「' + row.title + '」を削除しますか？ 配置済みの定義は残ります。')) return
                await repository.remove(row.id)
                await finish('削除しました。')
                return
            }
            const publish = row.visibility === 'private'
            const question = publish ? 'の名前・説明・内部構成を公開しますか？'
                : 'を非公開に戻しますか？ 取得済みのコピーは残ります。'
            if (!window.confirm('「' + row.title + '」' + question)) return
            await repository.update(row.id, {
                visibility: publish ? 'public' : 'private', revision: row.revision,
            })
            await finish('公開範囲を変更しました。')
        })
    }

    // どの入口でも同じ検証と保存形式を使う。
    function prepare(source: ModuleSource, previous?: GetModuleResponseType, partsForDraft?: Part[]) {
        const definition = buildDefinition(source)
        const targets = partsForDraft
            ? checkedTargets(partsForDraft, definition)
            : definition.interface.parameters.map((p) => p.target)
        setDraft({ definition, targets, previous })
    }

    // 選択された処理や教材から登録を始め、必要なら手順の選択画面へ移る。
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
            const selected = new Set(source.selectedIds)
            const hasProcess = source.nodes.some((node) => node.type !== 'imageInput' && selected.has(node.id))
            // 教材と既存の構成差し替えは従来の経路を維持する。
            if (!isLesson && !previous && !hasProcess) {
                setParts([])
                setStandard(true)
            } else {
                prepare(source, previous)
            }
            setTitle(previous?.title ?? initialTitle.slice(0, 200))
            setDescription(previous?.description ?? '')
        } catch (e) {
            setMessage(e instanceof Error ? e.message : '対象を確認してください。')
            if (!previous) setNotice(isLesson ? '教材を確認してください' : '処理の選択方法')
        }
    }

    // 更新後に画面の状態を初期化し、教材の通知または一覧の再取得を行う。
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

    // 確認済みのモジュール定義と公開パラメータを新規保存または更新する。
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
            const warning = previous.visibility === 'public' ? '更新後の内容も公開されます。' : ''
            if (!window.confirm('「' + previous.title + '」を更新しますか？' + warning +
                '配置済みのノードは変わりません。')) return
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
    const visible = rows.filter((row) => row.id !== editing?.id &&
        row.title.toLowerCase().includes(search.trim().toLowerCase()))
    const heading = editing ? '「' + editing.title + '」を編集'
        : composing ? '一覧から組み立てる'
            : draft?.previous ? '選択範囲で構成を置き換える'
                : draft || isLesson ? '処理を登録' : item?.title ?? 'モジュール一覧'
    const candidates = <>
        <div className="mod-bar mod-tabs">
            {composing && <button type="button" aria-pressed={standard} onClick={() => {
                setStandard(true)
                setMessage('')
                setSearch('')
            }}>画像処理</button>}
            <button type="button" aria-pressed={!standard && scope === 'mine'}
                onClick={() => void run(() => load('mine'))}>{composing ? '自作モジュール' : '自分の一覧'}</button>
            <button type="button" aria-pressed={!standard && scope === 'public'}
                onClick={() => void run(() => load('public'))}>公開一覧</button>
        </div>
        <input aria-label={standard ? '処理名で検索' : 'モジュール名で検索'}
            placeholder={standard ? '画像処理を検索' : '取得済みの名前で検索'} value={search}
            onChange={(e) => setSearch(e.target.value)} />
        {standard ? <OperationList search={search} onAdd={(part) => setParts([...(parts ?? []), part])} /> : <>
            {!composing && onUse && <small>左の「＋」で作業画面に追加。名前を押すと詳細を表示します。</small>}
            <ModuleRows rows={visible} onAdd={composing || onUse ? add : undefined}
                onDetail={composing ? undefined : (row) => void run(async () => showDetail(await detail(row)))}
                onManage={!composing && scope === 'mine' ? manage : undefined} />
            {!visible.length && !busy && <small>該当するモジュールはありません。</small>}
            {cursor && <button type="button" onClick={() => void run(() => load(scope, cursor))}>さらに表示</button>}
            {!composing && onUse && scope === 'mine' &&
                <small>追加先を公開すると、非公開モジュールの内部定義も閲覧できます。</small>}
        </>}
    </>

    return (
        <section className="mod-tools" aria-label={isLesson ? initialTitle + 'のモジュール操作' : '自作モジュール'}>
            {!isLesson && (
                <strong>
                    <LuBlocks aria-hidden="true" />
                    自作モジュール
                </strong>
            )}
            <div className="mod-bar">
                <button type="button" disabled={disabled || busy} onClick={() => begin()}>
                    {isLesson ? '教材から登録' : '登録'}
                </button>
                {isLesson ? lessonAction : (
                    <button type="button" disabled={disabled || busy} onClick={browse}>
                        一覧
                    </button>
                )}
            </div>
            <dialog className={composing ? 'mod-wide' : undefined} ref={dialog} aria-label="自作モジュール" onCancel={(e) => { if (busy) e.preventDefault() }}>
                <div className="mod-bar">
                    <strong>{notice || heading}</strong>
                    <button type="button" disabled={busy} onClick={() => dialog.current?.close()}>閉じる</button>
                </div>
                {editing && <p>
                    {editing.visibility === 'public' ? '公開中です。更新後の内容も公開されます。' : '非公開です。'}
                    変更は次に追加するノードから反映されます。
                </p>}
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
                                キャンバスの選択範囲で全手順を置き換える
                            </button>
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
                    </> : parts ? (
                        <ModuleComposer parts={parts} onChange={setParts}
                            onNext={() => void run(async () => prepare(compose(parts), editing, parts))}>
                            {candidates}
                        </ModuleComposer>
                    ) : candidates}
                    {draft && parts ? <button type="button" onClick={() => {
                        setParts(rememberChecks(parts, draft.definition, draft.targets))
                        setDraft(undefined)
                        setMessage('')
                    }}>手順に戻る</button> : editing ? <button type="button" onClick={browse}>
                        変更を破棄して一覧に戻る
                    </button> : !isLesson && (item || draft) && <button type="button" onClick={() => {
                        reset()
                        void run(() => load(scope))
                    }}>一覧に戻る</button>}
                </fieldset>}
            </dialog>
        </section>
    )
}
