// ワークスペースと教材の共有URL・表示中のURLを管理する。
// 共有リンクには現在の URL に含まれる無関係なクエリやハッシュを持ち込まない。
export function shareUrl(id: string) {
  const url = new URL(location.pathname, location.origin)
  url.searchParams.set('workspaceId', id)
  url.searchParams.set('mode', 'copy')
  return url.href
}

// 履歴を追加せず、現在のURLを指定ワークスペースの情報に更新する。
export function setWorkspaceUrl(id: string | null) {
  const url = new URL(location.href)
  url.searchParams.delete('mode')
  url.searchParams.delete('lessonId')
  if (id) url.searchParams.set('workspaceId', id)
  else url.searchParams.delete('workspaceId')
  if (location.href !== url.href) history.replaceState(history.state, '', url)
}

// 教材の直接リンク。通常クリックは画面内で開く。
export function lessonUrl(id: string) {
  const url = new URL(location.pathname, location.origin)
  url.searchParams.set('lessonId', id)
  return url.href
}
