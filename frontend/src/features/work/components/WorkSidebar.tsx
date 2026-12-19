// 画像入力・画像処理一覧・自作モジュールを作業画面のサイドバーに配置する。
import { ModulePanel, moduleOperation } from '@/features/modules'
import operationsJson from '@/shared/config/operations.json'
import type { OperationCatalog } from '@/shared/types/operation.types'
import { fromSelection } from '../services/moduleSelection'
import { useWork } from '../contexts/WorkControllerContext'
import ImageInputSection from './ImageInputSection'
import OperationListSection from './OperationListSection'

const { operations } = operationsJson as OperationCatalog

type Props = { showModules?: boolean }

// 画像入力・画像処理一覧と、必要に応じて自作モジュール機能を表示する。
export default function WorkSidebar({ showModules = true }: Props) {
  const { displayNodes, edges, isRunning, isStopping, addImageNode, addProcessNode } = useWork()
  return (
    <>
      <OperationListSection operations={operations} isRunning={isRunning} onAddProcessNode={addProcessNode}>
        <ImageInputSection isRunning={isRunning} onAddImageNode={addImageNode} />
      </OperationListSection>
      {showModules && (
        <ModulePanel
          disabled={isRunning || isStopping}
          read={() => fromSelection(displayNodes, edges)}
          onUse={(item) => addProcessNode(moduleOperation(item))}
        />
      )}
    </>
  )
}
