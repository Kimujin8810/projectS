// 教材カードの設定
import { FaArrowRight, FaChevronRight } from 'react-icons/fa'
import { getLessonImageUrl } from '../services/lessonAssets'
import { categoryLabels, getLessonCategory, getLessonFlow } from '../services/lessonCatalog'
import { lessonUrl } from '@/shared/services/workspaceUrl'
import type { LessonDefinition } from '../types/lesson.types'

// 教材の入力・出力画像のプレビューを表示する。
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

type Props = { lesson: LessonDefinition; onOpen: (id: string) => void }

// 教材の画像・処理手順・難易度を表示し、選択時に教材を開く。
export default function LessonCard({ lesson, onOpen }: Props) {
  const category = getLessonCategory(lesson)
  return (
    <a className="learning-card" href={lessonUrl(lesson.id)}
      onClick={(event) => {
        // 通常クリックは画面内で開く。明示的な別タブ操作やリンクのコピーは維持する。
        if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        onOpen(lesson.id)
      }}
      aria-label={`${lesson.cardTitle ?? lesson.title}（${lesson.title}）を開く`}>
      <div className="learning-card-previews">
        <Preview label="入力" fileName={lesson.imageFile} />
        <FaArrowRight className="learning-card-arrow" aria-hidden="true" />
        <Preview label="出力" fileName={lesson.previewFile} />
      </div>
      <div className="learning-card-title">
        <h2>{lesson.cardTitle ?? lesson.title}</h2>
        <FaChevronRight aria-hidden="true" />
      </div>
      <div className="learning-card-footer">
        <span>{getLessonFlow(lesson) || lesson.title}</span>
        <span className={`lesson-level lesson-level-${category}`}>{categoryLabels[category]}</span>
      </div>
    </a>
  )
}
