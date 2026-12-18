import { useEffect, useState } from 'react'
import { ListWorkspaces } from '@/api/v1/workspaces/client'
import type { ListWorkspacesResponseType } from '@/shared/types/api.db.types'

export type WorkspaceRow = ListWorkspacesResponseType['items'][number]

// 一覧とシートで共有する。既に取得した範囲は更新時にも維持する。
export function useWorkspaceList(scope: 'mine' | 'public', version: number, enabled = true) {
  const [items, setItems] = useState<WorkspaceRow[]>([])
  const [pages, setPages] = useState(1)
  const [more, setMore] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    if (!enabled) return
    let current = true
    const refresh = async () => {
      setError('')
      setLoading(true)
      const rows = new Map<string, WorkspaceRow>()
      let cursor: string | undefined
      try {
        for (let i = 0; i < pages; i++) {
          const result = await ListWorkspaces({ scope, cursor, limit: 20 })
          if (!current) return
          for (const row of result.items) rows.set(row.id, row)
          cursor = result.nextCursor ?? undefined
          if (!cursor) break
        }
        setItems([...rows.values()])
        setMore(!!cursor)
      } catch {
        if (current) setError('一覧の更新に失敗しました。')
      } finally {
        if (current) setLoading(false)
      }
    }
    void refresh()
    return () => { current = false }
  }, [enabled, pages, retry, scope, version])

  return {
    items, more, loading, error,
    refresh: () => setRetry((n) => n + 1),
    next: () => { if (!loading && more) setPages((n) => n + 1) },
  }
}
