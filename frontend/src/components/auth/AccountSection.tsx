// アカウント情報とログアウト機能の表示
import { useState } from 'react'
import { auth, googleAuth, logout } from '@/lib/firebase/auth'

// ログイン中のアカウント情報とログアウトボタンを表示する。
function AccountSection() {
  const [message, setMessage] = useState('')
  // 未保存データに関する確認を行い、ログアウトと失敗時の通知を処理する。
  const handleLogout = async () => {
    if (!window.confirm('未保存の変更と入力画像は失われます。ログアウトしますか？')) return
    try {
      await logout()
    } catch {
      setMessage('ログアウトできませんでした。もう一度お試しください。')
    }
  }

  return (
    <section className="sidebar-section account-section">
      <span>{googleAuth.currentUser?.displayName || googleAuth.currentUser?.email || auth.currentUser?.displayName || auth.currentUser?.email || 'ログイン中'}</span>
      <button type="button" className="sidebar-node-button" onClick={handleLogout}>
        ログアウト
      </button>
      {message && <p role="alert">{message}</p>}
    </section>
  )
}

export default AccountSection
