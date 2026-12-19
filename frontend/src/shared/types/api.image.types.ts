// 画像処理APIのリクエスト／レスポンス型定義
export type ImageProcessRequestType = {
  imageBase64: string
  processName: string
  arguments: string[]
}

export type ImageProcessResponseType = {
    condition: string
    imageBase64: string
    processName: string
}
