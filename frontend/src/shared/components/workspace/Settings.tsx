// 設定の内部管理
import { useEffect, useRef, useState } from 'react'
import { useTheme } from '@/shared/hooks/useTheme'
import type { ThemeMode } from '@/shared/hooks/useTheme'
import { BsGear } from 'react-icons/bs'

import AccountSection from "@/components/auth/AccountSection"

// テーマ選択とアカウント情報を含む設定メニューを管理する。
function Settings() {
  const { themeMode, setThemeMode } = useTheme()
  const [isOpen, setIsOpen] = useState(false)
  const settingsRef = useRef<HTMLElement>(null)

  // 設定メニューを開いている間だけ外側クリックとEscapeキーを監視する。
  useEffect(() => {
    if (!isOpen) return

    // 設定メニュー外のクリックを検出してメニューを閉じる。
    const closeOnOutsideClick = (event: PointerEvent) => {
      const target = event.target as Node
      if (!settingsRef.current?.contains(target)) {
        setIsOpen(false)
      }
    }
    // Escapeキーの入力で設定メニューを閉じる。
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false)
    }

    document.addEventListener('pointerdown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [isOpen])

  return (
    <section className="sidebar-settings" ref={settingsRef}>
      {isOpen && (
        <div className="sidebar-settings-menu" aria-label="設定">
          <label className="sidebar-field">
            表示テーマ
            <select
              className="theme-select"
              value={themeMode}
              onChange={(event) => setThemeMode(event.target.value as ThemeMode)}
            >
              <option value="light">ホワイト</option>
              <option value="dark">ダーク</option>
              <option value="system">システム</option>
            </select>
          </label>
          <AccountSection />
        </div>
      )}
      <button
        type="button"
        title="設定"
        className="sidebar-settings-button"
        aria-label="表示設定"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
      >
        <BsGear aria-hidden="true" />
      </button>
    </section>
  )
}

export default Settings;
