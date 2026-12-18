import { createContext, useContext } from 'react'
import type { WorkController } from '../hooks/useWorkController'

export const WorkControllerContext = createContext<WorkController | null>(null)

export function useWork() {
  const value = useContext(WorkControllerContext)
  if (!value) throw new Error('WorkProvider が未設定です。')
  return value
}
