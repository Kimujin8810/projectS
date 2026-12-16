import { useId, useState } from 'react'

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
          className="sidebar-node-button"
          disabled={isRunning}
          onClick={onAddImageNode}
        >
          ＋ 画像入力
        </button>
      </div>
    </section>
  )
}
