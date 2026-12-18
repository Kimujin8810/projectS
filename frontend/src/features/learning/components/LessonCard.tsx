import { FaArrowRight, FaExternalLinkAlt } from 'react-icons/fa'
import { getLessonImageUrl } from '../services/lessonAssets'
import { categoryLabels, getLessonCategory, getLessonFlow } from '../services/lessonCatalog'
import { lessonUrl } from '@/shared/services/workspaceUrl'
import type { LessonDefinition } from '../types/lesson.types'

function Preview({ label, fileName }: { label: string; fileName?: string }) {
  const src = getLessonImageUrl(fileName)
  return (
    <div className="lesson-preview">
      <span>{label}</span>
      <div className="lesson-preview-image">
        {src ? <img src={src} alt={`${label}画像の例`} draggable={false} /> : <span>画像未設定</span>}
      </div>
    </div>
  )
}

export default function LessonCard({ lesson }: { lesson: LessonDefinition }) {
  const category = getLessonCategory(lesson)
  return (
    <a className="learning-card" href={lessonUrl(lesson.id)} target="_blank" rel="noopener noreferrer"
      aria-label={`${lesson.cardTitle ?? lesson.title}（${lesson.title}）を新しいタブで開く`}>
      <div className="learning-card-previews">
        <Preview label="入力" fileName={lesson.imageFile} />
        <FaArrowRight className="learning-card-arrow" aria-hidden="true" />
        <Preview label="出力" fileName={lesson.previewFile} />
      </div>
      <div className="learning-card-title">
        <h2>{lesson.cardTitle ?? lesson.title}</h2>
        <FaExternalLinkAlt aria-hidden="true" />
      </div>
      <div className="learning-card-footer">
        <span>{getLessonFlow(lesson) || lesson.title}</span>
        <span className={`lesson-level lesson-level-${category}`}>{categoryLabels[category]}</span>
      </div>
    </a>
  )
}

