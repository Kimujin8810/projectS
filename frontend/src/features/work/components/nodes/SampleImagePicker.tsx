// サンプル画像選択ダイアログの表示と画像の読み込み
import { useContext, useEffect, useId, useRef, useState } from 'react'
import { SampleImagesContext } from '@/shared/contexts/SampleImagesContext'
import type { SampleImage } from '@/shared/contexts/SampleImagesContext'
import '../../styles/sample-image-picker.css'

type Props = {
    disabled: boolean
    hasImage: boolean
    onInsert: (image: string) => void
}

// サンプル画像の選択ダイアログと挿入処理の状態を管理する。
export default function SampleImagePicker({ disabled, hasImage, onInsert }: Props) {
    const images = useContext(SampleImagesContext)
    const dialog = useRef<HTMLDialogElement>(null)
    const titleId = useId()
    const request = useRef(0)
    const [open, setOpen] = useState(false)
    const [selected, setSelected] = useState<SampleImage>()
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')

    // 実行開始やノード削除の後に、古い読み込み結果を反映させない。
    useEffect(() => {
        if (disabled) dialog.current?.close()
        return () => { request.current += 1 }
    }, [disabled])

    if (!images.length) return null

    // 選択状態とエラーを初期化して画像選択ダイアログを開く。
    function showPicker() {
        setSelected(undefined)
        setLoading(false)
        setError('')
        setOpen(true)
        dialog.current?.showModal()
    }

    // 選択したサンプル画像を読み込み、古い結果を破棄して入力ノードへ渡す。
    async function insertImage() {
        if (!selected || loading || disabled) return
        const token = ++request.current
        setLoading(true)
        setError('')
        try {
            const image = await selected.load()
            if (token !== request.current || !dialog.current?.open) return
            onInsert(image)
            dialog.current.close()
        } catch {
            if (token === request.current) {
                setError('画像を読み込めませんでした。もう一度お試しください。')
            }
        } finally {
            if (token === request.current) setLoading(false)
        }
    }

    return (
        <>
            <button
                type="button"
                className="sample-trigger nodrag nopan"
                aria-haspopup="dialog"
                disabled={disabled}
                onClick={(event) => {
                    event.stopPropagation()
                    showPicker()
                }}
            >
                サンプル画像を選ぶ
            </button>

            <dialog
                ref={dialog}
                className="sample-picker nodrag nopan nowheel"
                aria-labelledby={titleId}
                onClick={(event) => event.stopPropagation()}
                onKeyDown={(event) => event.stopPropagation()}
                onClose={() => {
                    if (dialog.current?.open) return
                    request.current += 1
                    setOpen(false)
                }}
            >
                <h2 id={titleId}>サンプル画像を選ぶ</h2>
                <p>{hasImage ? '挿入すると現在の入力画像を置き換えます。' : '試したい処理に合う画像を選んでください。'}</p>
                <div className="sample-grid">
                    {open && images.map((image) => (
                        <button
                            type="button"
                            key={image.id}
                            aria-pressed={selected?.id === image.id}
                            disabled={loading}
                            onClick={() => {
                                setSelected(image)
                                setError('')
                            }}
                        >
                            <img src={image.url} alt="" draggable={false} />
                            <strong>{image.name}</strong>
                            <small>{image.hint}</small>
                        </button>
                    ))}
                </div>
                {error && <p role="alert">{error}</p>}
                <div className="sample-actions">
                    <button type="button" onClick={() => dialog.current?.close()}>キャンセル</button>
                    <button type="button" disabled={!selected || loading || disabled} onClick={insertImage}>
                        {loading ? '読み込み中…' : '挿入する'}
                    </button>
                </div>
            </dialog>
        </>
    )
}
