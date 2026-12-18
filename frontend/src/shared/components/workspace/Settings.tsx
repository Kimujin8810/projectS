import { useEffect, useRef, useState } from 'react'
import { useTheme } from '@/shared/hooks/useTheme'
import type { ThemeMode } from '@/shared/hooks/useTheme'
import { BsGear } from 'react-icons/bs'

function Settings() {
  const { themeMode, setThemeMode } = useTheme()
  const [isOpen, setIsOpen] = useState(false)
  const settingsRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!isOpen) return

    const closeOnOutsideClick = (event: PointerEvent) => {
      const target = event.target as Node
      if (!settingsRef.current?.contains(target)) {
        setIsOpen(false)
      }
    }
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
        <label className="sidebar-field sidebar-settings-menu">
          表示テーマ
        <select
          className="theme-select"
          value={themeMode}
          onChange={(event) => {
            setThemeMode(event.target.value as ThemeMode)
          }}
        >
          <option value="light">ホワイト</option>
          <option value="dark">ダーク</option>
          <option value="system">システム</option>
        </select>
        </label>
      )}
      <button
        type="button"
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
