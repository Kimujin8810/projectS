// 共有リンクには現在の URL に含まれる無関係なクエリやハッシュを持ち込まない。
export function shareUrl(id: string) {
  const url = new URL(location.pathname, location.origin)
  url.searchParams.set('workspaceId', id)
  url.searchParams.set('mode', 'copy')
  return url.href
}

export function setWorkspaceUrl(id: string | null) {
  const url = new URL(location.href)
  url.searchParams.delete('mode')
  if (id) url.searchParams.set('workspaceId', id)
  else url.searchParams.delete('workspaceId')
  if (location.href !== url.href) history.replaceState(history.state, '', url)
}
