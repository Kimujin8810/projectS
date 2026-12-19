// 選択されたカテゴリーと検索文字列を保持
import { useState } from 'react'
import type { ReactNode } from 'react'
import { LearningContext } from './LearningContext'
import type { LessonCategoryFilter } from '../types/lesson.types'

// 教材の検索文字列とカテゴリーの状態を子コンポーネントへ提供する。
export default function LearningProvider({ children }: { children: ReactNode }) {
  const [category, onCategoryChange] = useState<LessonCategoryFilter>('all')
  const [query, onQueryChange] = useState('')
  return (
    <LearningContext.Provider value={{ category, onCategoryChange, query, onQueryChange }}>
      {children}
    </LearningContext.Provider>
  )
}
