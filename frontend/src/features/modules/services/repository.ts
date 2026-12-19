// モジュールAPIの操作を共通のリポジトリとして提供する。
import {
    CreateModule, GetModule, ListModules, UpdateModule, DeleteModule,
} from '@/api/v1/modules/client'

// 教材ページで保存先を変える場合やテスト時は、同じ契約の実装を渡す。
export const moduleRepository = {
    create: CreateModule,
    list: ListModules,
    get: GetModule,
    update: UpdateModule,
    remove: DeleteModule,
}
export type ModuleRepository = typeof moduleRepository
