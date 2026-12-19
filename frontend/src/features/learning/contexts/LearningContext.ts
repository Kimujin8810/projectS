// カテゴリーと検索条件の共有Context
import { createContext, useContext } from 'react'
import type { LessonCategoryFilter } from '../types/lesson.types'

type LearningState = {
  category: LessonCategoryFilter
  onCategoryChange: (category: LessonCategoryFilter) => void
  query: string
  onQueryChange: (query: string) => void
}

export const LearningContext = createContext<LearningState | null>(null)

// 教材のカテゴリーと検索条件をContextから取得する。
export function useLearning() {
  const value = useContext(LearningContext)
  if (!value) throw new Error('LearningProvider が未設定です。')
  return value
}
