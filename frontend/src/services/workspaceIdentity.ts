// 認証導入前のローカル検証専用。認証導入後は auth-adapter の同名ファイルに差し替える。
export function workspaceUid(): string {
  if (!import.meta.env.DEV || !['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) {
    throw new Error('公開環境では Firebase 認証を接続してください。')
  }
  return import.meta.env.VITE_LOCAL_DEVELOPMENT_UID || 'local-dev'
}
