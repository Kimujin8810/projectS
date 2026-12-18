import { useState } from 'react'
import { auth, googleAuth, logout } from '@/lib/firebase/auth'

function AccountSection() {
  const [message, setMessage] = useState('')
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
