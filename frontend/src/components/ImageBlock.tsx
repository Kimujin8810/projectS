import { useState } from 'react'
import type { ChangeEvent } from 'react'

import DraggableBlock from './DraggableBlock'

import type {
    Position,
} from '../types/block.types'

type ImageBlockProps = {
    position: Position
    onMove: (position: Position) => void
    onDelete: () => void
}

export default function ImageBlock({
    position,
    onMove,
    onDelete,
}: ImageBlockProps) {

    const [base64, setBase64] = useState('')

    // 画像ファイルの読み込み
    const handleImageChange = (
        event: ChangeEvent<HTMLInputElement>
    ) => {
        const file = event.target.files?.[0]

        if (!file) return

        const reader = new FileReader()

        reader.onload = () => {
            setBase64(reader.result as string)
        }

        reader.readAsDataURL(file)
    }

    return (
        <DraggableBlock
            title="画像入力"
            position={position}
            onMove={onMove}
            onDelete={onDelete}
        >
            <label>
                ファイルの選択

                <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageChange}
                />
            </label>

            <div className="image-preview">
                {base64 ? (
                    <img
                        src={base64}
                        alt="選択した画像"
                        draggable={false}
                    />
                ) : (
                    <p>画像が選択されていません</p>
                )}
            </div>
        </DraggableBlock>
    )
}