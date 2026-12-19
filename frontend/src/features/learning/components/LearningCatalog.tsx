// 教材一覧等の表示
import { FaSearch } from 'react-icons/fa'
import { LessonModuleActions } from '@/features/modules'
import type { OpenLesson } from '@/shared/types/workspace.types'
import { filterLessons } from '../services/lessonCatalog'
import { useLearning } from '../contexts/LearningContext'
import LessonCard from './LessonCard'

// 選択カテゴリーと検索語で教材を絞り込み、カード一覧を表示する。
export default function LearningCatalog({ onOpenLesson }: { onOpenLesson: OpenLesson }) {
  const { category, query, onQueryChange } = useLearning()
  const filtered = filterLessons(category, query)
  return (
    <main className="learning-catalog">
      <header className="learning-catalog-header">
        <div>
          <h1>教材を探す</h1>
          <p>左が入力例、右が処理結果のイメージです。</p>
        </div>
        <label className="learning-search">
          <FaSearch aria-hidden="true" />
          <input type="search" placeholder="目的・処理名で検索" aria-label="教材を検索"
            value={query} onChange={(event) => onQueryChange(event.target.value)} />
        </label>
      </header>
      {filtered.length ? (
        <div className="learning-card-grid" aria-label="教材一覧">
          {filtered.map((lesson) => (
            <div className="mod-lesson-entry" key={lesson.id}>
              <LessonCard lesson={lesson} onOpen={onOpenLesson} />
              <LessonModuleActions lesson={lesson} onOpenLesson={onOpenLesson} />
            </div>
          ))}
        </div>
      ) : (
        <div className="learning-empty" role="status">
          <strong>該当する教材がありません。</strong>
          <button type="button" onClick={() => onQueryChange('')}>検索条件をクリア</button>
        </div>
      )}
    </main>
  )
}
