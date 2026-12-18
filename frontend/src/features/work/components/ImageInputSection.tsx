import { useId } from 'react'
import { BsPlus } from 'react-icons/bs'

type ImageInputSectionProps = {
  isRunning: boolean
  onAddImageNode: () => void
}

export default function ImageInputSection({
  isRunning,
  onAddImageNode,
}: ImageInputSectionProps) {
  const sectionId = useId()

  return (
    <section className="sidebar-section">

      <div
        id={sectionId}
        className="sidebar-section-content"
      >
        <button
          type="button"
          className="sidebar-node-button sidebar-add-operation-button"
          disabled={isRunning}
          onClick={onAddImageNode}
        >
          <BsPlus className="sidebar-node-button-icon" aria-hidden="true" />
          <span className="sidebar-node-button-label">画像入力</span>
        </button>
      </div>
    </section>
  )
}
