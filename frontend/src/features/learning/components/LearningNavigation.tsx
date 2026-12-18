import { lessonCategories } from '@/features/learning/services/lessonCatalog'
import { FaBook } from "react-icons/fa";
import { useLearning } from '../contexts/LearningContext'

export default function LearningNavigation() {
  const { category, onCategoryChange } = useLearning()
  return (
    <section className="learning-navigation" aria-label="教材のカテゴリ">
      <h2><FaBook /> 教材を探す</h2>
      <div className="learning-categories">
        {lessonCategories.map((item) => (
          <button key={item.id} type="button" aria-pressed={category === item.id}
            onClick={() => onCategoryChange(item.id)}>
            {item.label}
          </button>
        ))}
      </div>
      <div className="learning-sidebar-note">
        <strong>今の作業はそのまま</strong>
        <p>教材は別のブラウザタブで開きます。元の作業はこのタブに残ります。</p>
      </div>
    </section>
  )
}
