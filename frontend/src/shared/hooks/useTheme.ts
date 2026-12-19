// テーマ（ライト・ダーク・システム）の選択と適用
import { useState, useLayoutEffect } from 'react'
// 選択可能なテーマ
export type ThemeMode = 'light' | 'dark' | 'system'
// テーマの保存キー
const THEME_STORAGE_KEY = 'projectS-theme'
// 保存されたテーマを取得する
function getSavedTheme(): ThemeMode {
  try {
    const savedTheme = localStorage.getItem(THEME_STORAGE_KEY)
    if (
      savedTheme === 'light' ||
      savedTheme === 'dark' ||
      savedTheme === 'system'
    ) {
      return savedTheme
    }
  } catch {
    // 保存情報を取得できない場合はシステム設定を使用
  }
  return 'system'
}
// テーマ管理用カスタムフック
export function useTheme() {
  // 選択中のテーマ
  const [themeMode, setThemeMode] = useState<ThemeMode>(getSavedTheme)
  // テーマの適用・保存とOSの配色変更に対応するイベント監視を行う。
  useLayoutEffect(() => {
    // OSのダークモード設定を取得
    const mediaQuery = window.matchMedia(
      '(prefers-color-scheme: dark)'
    )
    // 画面へテーマを適用する
    const applyTheme = () => {
      const resolvedTheme =
        themeMode === 'system'
          ? mediaQuery.matches
            ? 'dark'
            : 'light'
          : themeMode
      document.documentElement.dataset.theme = resolvedTheme
    }
    // テーマを適用
    applyTheme()
    // 選択したテーマを保存
    try {
      localStorage.setItem(THEME_STORAGE_KEY, themeMode)
    } catch {
      // 保存できない場合もテーマ切り替えは継続する
    }
    // システム設定が変更された場合にテーマを更新
    if (themeMode === 'system') {
      mediaQuery.addEventListener('change', applyTheme)
    }
    // イベントリスナーの解除
    return () => {
      mediaQuery.removeEventListener('change', applyTheme)
    }
  }, [themeMode])
  return {
    themeMode,
    setThemeMode,
  }
}
