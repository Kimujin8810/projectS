// 処理結果をpngでダウンロード
import { useState } from 'react'
import { GiSaveArrow } from "react-icons/gi";
import { RiLoader2Fill } from "react-icons/ri";
import '../../styles/image-download.css'

type ImageDownloadButtonProps = {
  imageSource: string
  fileName: string
}

// PNG形式で画像を保存するボタンと保存状態・エラーを表示する。
export default function ImageDownloadButton({
  imageSource,
  fileName,
}: ImageDownloadButtonProps) {
  // 保存処理の状態
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState('')

  // 画像をPNG形式で保存する
  const handleDownload = async () => {
    if (!imageSource || isSaving) return

    setIsSaving(true)
    setError('')

    try {
      // 処理結果の画像を読み込む
      const image = new Image()
      image.src = imageSource

      await image.decode()

      // Canvasを生成する
      const canvas = document.createElement('canvas')

      canvas.width = image.naturalWidth
      canvas.height = image.naturalHeight

      const context = canvas.getContext('2d')

      if (!context) {
        throw new Error('画像の変換に失敗しました')
      }

      // Canvasに画像を描画する
      context.drawImage(image, 0, 0)

      // PNG形式のBlobに変換する
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((result) => {
          if (result) {
            resolve(result)
          } else {
            reject(new Error('PNGへの変換に失敗しました'))
          }
        }, 'image/png')
      })

      // ダウンロード用のURLを生成する
      const url = URL.createObjectURL(blob)

      // ダウンロード用のリンクを生成する
      const link = document.createElement('a')

      link.href = url
      link.download = fileName

      document.body.appendChild(link)
      link.click()
      link.remove()

      // ダウンロード用URLを解放する
      window.setTimeout(() => {
        URL.revokeObjectURL(url)
      }, 1000)
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : '画像の保存に失敗しました'
      )
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="image-download-control nodrag nopan">
      {/* 保存ボタン */}
      <button
        type="button"
        className="image-download-button nodrag nopan"
        disabled={!imageSource || isSaving}
        title="処理結果をPNG形式で保存"
        onClick={(event) => {
          event.stopPropagation()
          void handleDownload()
        }}
      >
        {isSaving ? <RiLoader2Fill /> : <GiSaveArrow />}
      </button>

      {/* 保存エラー */}
      {error && (
        <p className="image-download-error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
