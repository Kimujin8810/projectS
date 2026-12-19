// 教材からの非公開登録、保存不要のモジュール化の例の表示
import type { CreateWorkspaceRequestType } from '@/shared/types/api.db.types'
import type { OpenLesson } from '@/shared/types/workspace.types'
import { fromStoredLesson } from '../services/lesson'
import { exampleTransform, getLessonExample } from '../services/lessonTrial'
import ModulePanel from './ModulePanel'

type Props = {
    lesson: CreateWorkspaceRequestType & { id: string }
    onOpenLesson: OpenLesson
}

// 教材の非公開登録と、保存不要のモジュール化の例を分ける。
export default function LessonModuleActions({ lesson, onOpenLesson }: Props) {
    const example = getLessonExample(lesson.id)
    return (
        <ModulePanel
            mode="lesson"
            initialTitle={lesson.title}
            read={() => fromStoredLesson(lesson)}
            lessonAction={example && (
                <button type="button" onClick={() => onOpenLesson(lesson.id, exampleTransform(example))}>
                    モジュール化の例を見る
                </button>
            )}
        />
    )
}
