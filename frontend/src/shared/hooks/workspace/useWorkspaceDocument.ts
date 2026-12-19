// ワークスペースの保存先・取得・保存・切り替え・削除を統括する共通フック
import { useEffect, useRef, useState } from 'react'
import {
  CreateWorkspace, GetWorkspace, UpdateWorkspace, DeleteWorkspace,
} from '@/api/v1/workspaces/client'
import { defaultViewport, restoreWorkspace } from '@/shared/services/workspaceDeserializer'
import { readBackup } from '@/shared/services/workspaceBackup'
import { setWorkspaceUrl } from '@/shared/services/workspaceUrl'
import { workspaceUid } from '@/shared/services/workspaceIdentity'
import { useWorkspaceBackup } from './useWorkspaceBackup'
import type { Editor, Navigation, Target, Restored, LessonLoader, WorkspaceScope } from '@/shared/types/workspace.types'

// 初期タイトル・空のノードと接続・初期表示位置を持つページを作る。
const blank = (): Restored => ({
  title: '無題のワークスペース', description: '', nodes: [], edges: [], viewport: defaultViewport,
})

// 編集状態は作業機能、保存先・更新番号はこの共通フックが保持する。
// 教材の実装には直接依存せず、共通の読み込みインターフェースを受け取る。
export function useWorkspaceDocument(editor: Editor, loadLesson: LessonLoader, scope: WorkspaceScope = 'work') {
  const isLesson = scope === 'lesson'
  const [uid] = useState(workspaceUid)
  const [target, setTarget] = useState<Target | null>(null)
  const [viewport, setViewport] = useState(defaultViewport)
  const [message, setMessage] = useState('')
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [retry, setRetry] = useState(0)
  const [version, setVersion] = useState(0)
  const lock = useRef(false)
  // 教材は画面内で保持し、通常作業用の sessionStorage を変更しない。
  const backup = useWorkspaceBackup(editor, viewport, uid, target, ready, !isLesson)

  // 取得したページを編集画面に反映し、保存先・表示位置・未保存状態を更新する。
  function activate(page: Restored, next: Target | null, edited: boolean, text: string) {
    if (!isLesson) setWorkspaceUrl(next?.id ?? null)
    editor.replace(page)
    setViewport(page.viewport)
    setTarget(next)
    backup.resetDirty(edited)
    setMessage(text)
    setReady(true)
  }

  // 他人の公開データと共有 URL は、元の ID を持たない下書きにする。
  async function fetchPage(id: string, copy: boolean) {
    const data = await GetWorkspace(id)
    if (data.id !== id) throw new Error('保存先が一致しません。')
    const own = data.ownerUid === uid
    if ((copy || !own) && data.visibility !== 'public') {
      throw new Error('このワークスペースは公開されていません。')
    }
    const page = restoreWorkspace(data)
    if (copy || !own) {
      page.title = (page.title + '（コピー）').slice(0, 200)
      return { page, next: null, edited: true, text: 'コピーを開きました。保存すると自分の非公開データになります。' }
    }
    const next: Target = { id, revision: data.revision, visibility: data.visibility }
    return { page, next, edited: false, text: '読み込みました。入力画像は再選択してください。' }
  }

  // 初回表示だけ復元する。StrictMode で破棄されたリクエストは画面に反映しない。
  useEffect(() => {
    let active = true
    // 初回表示や再試行時に教材の初期状態、下書きまたは保存データを読み込む。
    async function start() {
      // 教材領域は通常作業の URL や下書きを復元しない。
      if (isLesson) {
        activate(blank(), null, false, '')
        return
      }
      const params = new URLSearchParams(location.search)
      const id = params.get('workspaceId')
      const copy = params.get('mode') === 'copy'
      const reload = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
      let cached = null
      if (!copy && reload?.type === 'reload') {
        try { cached = readBackup(uid, id) } catch {
          throw new Error('下書きを読み込めません。ストレージ設定を確認してください。')
        }
      }
      if (cached) {
        // 別タブの変更を古い revision で上書きしない。競合した下書きは別のコピーとして保護。
        if (cached.target) {
          const latest = await GetWorkspace(cached.target.id).catch(() => null)
          if (!active) return
          if (!latest) {
            // ローカルの編集を救出する。取得できなかった ID に対しては書き込まない。
            activate(cached.page, null, true, '保存先を確認できないため下書きのコピーを開きました。再接続後に新規保存できます。')
            return
          }
          if (latest.ownerUid !== uid) throw new Error('所有者が異なります。')
          if (latest.revision !== cached.target.revision) {
            if (cached.dirty) {
              activate(cached.page, null, true, '別の更新があるため、下書きを非公開の新規コピーとして復元しました。')
            } else {
              activate(restoreWorkspace(latest), {
                id: latest.id, revision: latest.revision, visibility: latest.visibility,
              }, false, '他の画面で更新された最新版を読み込みました。入力画像は再選択してください。')
            }
            return
          }
        }
        activate(cached.page, cached.target, cached.dirty, cached.page.nodes.some((n) => n.type === 'imageInput' && !n.data.imageBase64)
          ? 'このタブの作業を復元しました。未設定の入力画像は再選択してください。' : 'このタブの作業を復元しました。')
      } else if (id) {
        const result = await fetchPage(id, copy)
        if (active) activate(result.page, result.next, result.edited, result.text)
      } else {
        activate(blank(), null, false, '')
      }
    }
    void start().catch((error) => {
      if (active) setMessage(error instanceof Error && isLesson
        ? error.message : '復元できません。接続先・公開範囲・ログイン状態を確認してください。')
    })
    return () => { active = false }
    // 起動・再試行時以外に画面の編集で再取得しない。
  }, [retry, uid, loadLesson, isLesson])

  // 保存・切替・削除を直列化する。失敗時は編集中のデータを破棄しない。
  async function run(task: () => Promise<void>) {
    if (lock.current || !ready) return false
    lock.current = true
    setBusy(true)
    setMessage('')
    try {
      if (workspaceUid() !== uid) throw new Error('利用者が変わりました。')
      await task()
      setVersion((value) => value + 1)
      return true
    } catch (error) {
      const cause = error instanceof Error ? error.message : ''
      setMessage(cause && cause !== 'API request failed' && cause !== 'Failed to fetch'
        ? cause : '操作に失敗しました。通信・権限・他のタブでの更新を確認してください。変更は別名でも保存できます。')
      return false
    } finally {
      lock.current = false
      setBusy(false)
    }
  }

  // 新規、上書き、別名保存を共通化する。共有のコピーと別名保存は必ず新規登録。
  async function persist(asCopy = false) {
    const title = editor.title.trim()
    if (!title) throw new Error('ワークスペース名を入力してください。')
    const request = { ...backup.request, title }
    let next: Target
    if (target && !asCopy && !isLesson) {
      const result = await UpdateWorkspace(target.id, { ...request, revision: target.revision })
      next = { ...target, revision: result.revision }
    } else {
      const result = await CreateWorkspace(request)
      next = { id: result.id, revision: result.revision, visibility: result.visibility }
    }
    // 教材を保存しても、教材領域を保存先に結び付けない。
    if (isLesson) {
      setTarget(null)
      // setMessage('マイワークスペースに非公開コピーを保存しました。入力画像は DB に含まれません。')
    } else {
      setWorkspaceUrl(next.id)
      setTarget(next)
      // setMessage('保存しました。入力画像は DB に含まれません。')
    }
    backup.resetDirty(false)
    return next
  }

  // 移動前の保存に失敗した場合は、切り替え先の取得も画面の変更も行わない。
  function navigate(to: Navigation, saveFirst: boolean) {
    return run(async () => {
      if (editor.running) throw new Error('実行を停止してください。')
      if (to.type === 'lesson') {
        // 教材は元の保存先と切り離した新規下書きとして開く。
        const original = await loadLesson(to.id)
        // 変換に失敗した場合も、現在編集中の教材を保持する。
        const page = to.transform ? to.transform(original) : original
        if (saveFirst) await persist()
        // 教材の変換後のページを反映する。以下の通知文を生成する処理は無効化され、現在は既存のmessageを渡す。
        // const message = to.transform
        //   ? ''
        //   : ''

        activate(page, null, !isLesson || Boolean(to.transform), message)
        return
      }
      const current = saveFirst ? await persist() : target
      const id = to.type === 'open' ? to.id : to.type === 'reload' ? current?.id : null
      if (!id) {
        activate(blank(), null, false, '')
        return
      }
      const result = await fetchPage(id, to.type === 'open' && to.copy)
      activate(result.page, result.next, result.edited, result.text)
    })
  }

  // 左上とシートの ＋ は同じ処理。名前を確定した時点で非公開の空シートを登録する。
  function createNamed(title: string, saveFirst: boolean) {
    return run(async () => {
      if (editor.running) throw new Error('実行を停止してください。')
      if (!title.trim()) throw new Error('ワークスペース名を入力してください。')
      if (saveFirst) await persist()
      const page = { ...blank(), title: title.trim() }
      const result = await CreateWorkspace({
        title: page.title, description: '',
        graph: { nodes: [], edges: [] },
        layout: { positions: [], viewport: page.viewport },
      })
      activate(page, { id: result.id, revision: result.revision, visibility: result.visibility },
        false, '新しいワークスペースを作成しました。')
    })
  }

  // 別の行の公開設定はその行の revision だけで更新する。編集中の保存先は変えない。
  function changeVisibility(value: Target['visibility'], row: Target | null = target) {
    return run(async () => {
      if (!row) throw new Error('保存先がありません。')
      const current = target?.id === row.id
      if (current && value === 'public' && backup.dirty) {
        throw new Error('公開する前に変更を保存してください。')
      }
      const result = await UpdateWorkspace(row.id, {
        revision: current && target ? target.revision : row.revision, visibility: value,
      })
      if (current && target) {
        setTarget({ ...target, revision: result.revision, visibility: value })
        backup.resetDirty(backup.dirty)
      }
      setMessage(value === 'public' ? '公開しました。対象の「…」からリンクをコピーできます。' : '非公開に戻しました。')
    })
  }

  // 実行・未保存状態を確認して指定IDのワークスペースを削除する。
  function remove(id: string) {
    return run(async () => {
      if (editor.running || (target?.id === id && backup.dirty)) {
        throw new Error('実行を停止し、未保存の変更を保存するか別の作業に切り替えてください。')
      }
      await DeleteWorkspace(id)
      if (target?.id === id) activate(blank(), null, false, '削除しました。')
      else setMessage('削除しました。')
    })
  }

  return {
    target, viewport, setViewport, ready, busy, message, version, running: editor.running,
    dirty: backup.dirty, warning: backup.warning, setMessage,
    // 共通の通信制御を通して保存を行う。
    save: (copy = false) => run(async () => { await persist(copy) }),
    navigate, createNamed, changeVisibility, remove,
    // エラー通知を消去し、初期取得を再試行する。
    retry: () => { setMessage(''); setRetry((value) => value + 1) },
    // 空のワークスペースで編集を開始する。
    startBlank: () => activate(blank(), null, false, ''),
  }
}
