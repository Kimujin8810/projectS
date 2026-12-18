import operationsJson from '@/shared/config/operations.json'
import type { OperationCatalog } from '@/shared/types/operation.types'
import { useWork } from '../contexts/WorkControllerContext'
import ImageInputSection from './ImageInputSection'
import OperationListSection from './OperationListSection'

const { operations } = operationsJson as OperationCatalog

export default function WorkSidebar() {
  const { isRunning, addImageNode, addProcessNode } = useWork()
  return (
    <OperationListSection operations={operations} isRunning={isRunning} onAddProcessNode={addProcessNode}>
      <ImageInputSection isRunning={isRunning} onAddImageNode={addImageNode} />
    </OperationListSection>
  )
}
