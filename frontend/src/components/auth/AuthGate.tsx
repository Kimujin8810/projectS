// Firebaseの認証状態に応じてログイン画面またはアプリを表示する。
import { Fragment, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { onAuthStateChanged, type User } from 'firebase/auth'
import { auth, authReady, googleAuth, loginWithGoogle, loginWithTestGoogleUser } from '@/lib/firebase/auth'
import { useEmulator } from '@/lib/firebase/init'
import '@/features/work/styles/auth.css'

// 認証状態を監視し、初期化・ログイン中・認証完了時の画面を切り替える。
export default function AuthGate({ children }: { children: ReactNode }) {
  const [users, setUsers] = useState<{ emulator: User | null | undefined; google: User | null | undefined }>({ emulator: undefined, google: undefined })
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  // 認証の初期化完了後に状態監視を開始し、画面破棄時に監視を解除する。
  useEffect(() => {
    let active = true
    let unsubscribe: (() => void)[] = []
    authReady.then(() => {
      if (!active) return
      unsubscribe = [
        onAuthStateChanged(auth, (emulator) => setUsers((value) => ({ ...value, emulator, ...(googleAuth === auth ? { google: emulator } : {}) }))),
        ...(googleAuth === auth ? [] : [onAuthStateChanged(googleAuth, (google) => setUsers((value) => ({ ...value, google })))]),
      ]
    }).catch(() => {
      if (active) setMessage('認証を開始できません。設定とブラウザの保存機能を確認してください。')
    })
    return () => {
      active = false
      unsubscribe.forEach((stop) => stop())
    }
  }, [])

  // 指定されたログイン処理を実行し、処理中の状態とエラーを管理する。
  const handleLogin = async (login: () => Promise<unknown>) => {
    setBusy(true)
    setMessage('')
    try {
      await login()
    } catch (error) {
      const code = typeof error === 'object' && error !== null && 'code' in error
        ? String(error.code)
        : ''
      setMessage(`ログインを完了できませんでした。接続先と Auth Emulator の起動状態を確認してください。${code ? ` (${code})` : ''}`)
    } finally {
      setBusy(false)
    }
  }

  const user = users.google ?? users.emulator
  if (user) return <Fragment key={user.uid}>{children}</Fragment>

  return (
    <main className="auth-gate">
      <h1>ProjectS</h1>
      {users.emulator === undefined || users.google === undefined ? (
        !message && <p>ログイン状態を確認中…</p>
      ) : (
        <div className="auth-options">
          {useEmulator && (
            <button type="button" onClick={() => handleLogin(loginWithTestGoogleUser)} disabled={busy}>
              {busy ? '確認中…' : 'テスト用 Google ユーザーでログイン'}
            </button>
          )}
          <button type="button" onClick={() => handleLogin(loginWithGoogle)} disabled={busy}>
            {busy ? '確認中…' : 'Google アカウントを選択'}
          </button>
        </div>
      )}
      {message && <p role="alert">{message}</p>}
    </main>
  )
}
