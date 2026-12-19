// 作業画面全体の状態と操作関数を利用するContext
import { createContext, useContext } from 'react'
import type { WorkController } from '../hooks/useWorkController'

export const WorkControllerContext = createContext<WorkController | null>(null)

// 作業画面のControllerをContextから取得する。
export function useWork() {
  const value = useContext(WorkControllerContext)
  if (!value) throw new Error('WorkProvider が未設定です。')
  return value
}
