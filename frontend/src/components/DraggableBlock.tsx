import { useRef } from 'react'

import type {
    ReactNode,
    PointerEvent,
} from 'react'

import type {
    Position,
} from '../types/block.types'

type DraggableBlockProps = {
    title: string
    position: Position
    onMove: (position: Position) => void
    onDelete: () => void
    children: ReactNode
}

export default function DraggableBlock({
    title,
    position,
    onMove,
    onDelete,
    children,
}: DraggableBlockProps) {

    const dragOffset = useRef<Position | null>(null)

    // ドラッグ開始
    const handlePointerDown = (
        event: PointerEvent<HTMLDivElement>
    ) => {
        if (event.button !== 0) return

        dragOffset.current = {
            x: event.clientX - position.x,
            y: event.clientY - position.y,
        }

        event.currentTarget.setPointerCapture(
            event.pointerId
        )
    }

    // ドラッグ中
    const handlePointerMove = (
        event: PointerEvent<HTMLDivElement>
    ) => {
        if (!dragOffset.current) return

        onMove({
            x: event.clientX - dragOffset.current.x,
            y: event.clientY - dragOffset.current.y,
        })
    }

    // ドラッグ終了
    const handlePointerUp = () => {
        dragOffset.current = null
    }

    return (
        <div
            className="block"
            style={{
                left: position.x,
                top: position.y,
            }}
        >
            <div
                className="block-header"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                onLostPointerCapture={handlePointerUp}
            >
                <span>{title}</span>

                <button
                    type="button"
                    className="block-delete"
                    onPointerDown={(event) =>
                        event.stopPropagation()
                    }
                    onClick={onDelete}
                >
                    ×
                </button>
            </div>

            <div className="block-content">
                {children}
            </div>
        </div>
    )
}