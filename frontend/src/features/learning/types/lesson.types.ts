// 教材のデータ型
import type { CreateWorkspaceRequestType } from '@/shared/types/api.db.types'

export type LessonCategory = 'intro' | 'basic' | 'applied'
export type LessonCategoryFilter = LessonCategory | 'all'

// 教材は保存済みワークスペースと同じ graph / layout 形式で定義する。
export type LessonDefinition = CreateWorkspaceRequestType & {
  id: string
  description: string
  cardTitle?: string
  category?: LessonCategory
  imageFile?: string
  previewFile?: string
}

export type LessonCatalog = {
  lessons: LessonDefinition[]
}
