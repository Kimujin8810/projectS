import { useState } from 'react'

import ImageBlock from '../components/ImageBlock'

import type {
    ImageBlockType,
    Position,
} from '../types/block.types'

export default function WorkspacePage() {

    const [blocks, setBlocks] =
        useState<ImageBlockType[]>([])

    // ブロックを生成
    const addBlock = () => {

        const newBlock: ImageBlockType = {
            id: crypto.randomUUID(),
            position: {
                x: 50,
                y: 50,
            },
        }

        setBlocks((previous) => [
            ...previous,
            newBlock,
        ])
    }

    // ブロックの座標を更新
    const moveBlock = (
        id: string,
        position: Position
    ) => {
        setBlocks((previous) =>
            previous.map((block) =>
                block.id === id
                    ? { ...block, position }
                    : block
            )
        )
    }

    // ブロックを削除
    const deleteBlock = (id: string) => {
        setBlocks((previous) =>
            previous.filter((block) => block.id !== id)
        )
    }

    return (
        <div className="workspace-container">

            <div className="toolbar">
                <button
                    type="button"
                    onClick={addBlock}
                >
                    ＋ ブロックを追加
                </button>
            </div>

            <div className="workspace">

                {blocks.map((block) => (
                    <ImageBlock
                        key={block.id}
                        position={block.position}
                        onMove={(position) =>
                            moveBlock(block.id, position)
                        }
                        onDelete={() =>
                            deleteBlock(block.id)
                        }
                    />
                ))}

            </div>
        </div>
    )
}