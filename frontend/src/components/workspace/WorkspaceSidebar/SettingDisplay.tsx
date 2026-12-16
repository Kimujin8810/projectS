import { useTheme } from '@/hooks/useTheme'
import type { ThemeMode } from '@/hooks/useTheme'

function SettingDisplay() {
  const { themeMode, setThemeMode } = useTheme()

  return (
    <section className="sidebar-section">
      <h2>表示設定</h2>

      <label className="sidebar-field">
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
    </section>
  )
}

export default SettingDisplay