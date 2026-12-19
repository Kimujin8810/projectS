// 教材のカテゴリー分類等
import { lessons } from '@/features/learning/services/lessonLoader'
import operationsJson from '@/shared/config/operations.json'
import type { OperationCatalog } from '@/shared/types/operation.types'
import type { LessonCategory, LessonCategoryFilter, LessonDefinition } from '@/features/learning/types/lesson.types'

const labels = new Map((operationsJson as OperationCatalog).operations.map((operation) => [operation.type, operation.label]))

export const lessonCategories: { id: LessonCategoryFilter; label: string }[] = [
  { id: 'all', label: 'すべて' },
  { id: 'intro', label: '画像処理の入門' },
  { id: 'basic', label: '画像処理の基礎' },
  { id: 'applied', label: '画像処理の応用' },
]

export const categoryLabels: Record<LessonCategory, string> = { intro: '入門', basic: '基礎', applied: '応用' }

// 教材のカテゴリーを判定し、入門・応用以外は基礎として扱う。
export function getLessonCategory(lesson: LessonDefinition): LessonCategory {
  return lesson.category === 'intro' || lesson.category === 'applied' ? lesson.category : 'basic'
}

// 教材のフローに含まれる画像処理名を表示用の文字列にする。
export function getLessonFlow(lesson: LessonDefinition): string {
  const nodes = lesson.graph.nodes
  if (!Array.isArray(nodes)) return ''
  return nodes.flatMap((node) => typeof node?.type === 'string' && node.type !== 'imageInput'
    ? [labels.get(node.type) ?? node.type] : []).join(' → ')
}

// カテゴリーと検索語に一致する教材を抽出する。
export function filterLessons(category: LessonCategoryFilter, query: string) {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  return lessons.filter((lesson) => {
    if (category !== 'all' && getLessonCategory(lesson) !== category) return false
    const text = [lesson.title, lesson.cardTitle, lesson.description, getLessonFlow(lesson)].join(' ').toLowerCase()
    return words.every((word) => text.includes(word))
  })
}
