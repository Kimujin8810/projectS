// 教材を再利用するための処理
import catalog from '@/features/learning/config/lessons.json'
import type { LessonCatalog } from '@/features/learning/types/lesson.types'
import type { Restored } from '@/shared/types/workspace.types'
import { restoreWorkspace } from '@/shared/services/workspaceDeserializer'
import { loadLessonImage } from '@/features/learning/services/lessonAssets'

export const { lessons } = catalog as LessonCatalog

// 保存済みワークスペースと同じ復元処理を通し、処理名・端子を検証する。
export async function loadLesson(id: string): Promise<Restored> {
  const lesson = lessons.find((item) => item.id === id)
  if (!lesson) throw new Error('教材が見つかりません。')

  const page = restoreWorkspace(lesson)
  const image = lesson.imageFile ? await loadLessonImage(lesson.imageFile) : ''

  // 同じ教材を再度開いた場合も、前のノード状態を引き継がない。
  const ids = new Map(page.nodes.map((node) => [node.id, crypto.randomUUID()]))
  return {
    ...page,
    nodes: page.nodes.map((node) => node.type === 'imageInput'
      ? { ...node, id: ids.get(node.id)!, data: { ...node.data, imageBase64: image } }
      : { ...node, id: ids.get(node.id)! }),
    edges: page.edges.map((edge) => ({
      ...edge,
      id: crypto.randomUUID(),
      source: ids.get(edge.source)!,
      target: ids.get(edge.target)!,
    })),
  }
}
