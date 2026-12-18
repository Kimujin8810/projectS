import { FaSearch } from 'react-icons/fa'
import { filterLessons } from '../services/lessonCatalog'
import { useLearning } from '../contexts/LearningContext'
import LessonCard from './LessonCard'

export default function LearningCatalog({ onOpenLesson }: { onOpenLesson: (id: string) => void }) {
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
          {filtered.map((lesson) => <LessonCard key={lesson.id} lesson={lesson} onOpen={onOpenLesson} />)}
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
