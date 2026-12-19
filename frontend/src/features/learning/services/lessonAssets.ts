// assets内の教材画像をビルド時に一括取得する。
const lessonImages = import.meta.glob<string>(
  '../assets/**/*.{[pP][nN][gG],[jJ][pP][gG],[jJ][pP][eE][gG],[bB][mM][pP]}',
  { eager: true, query: '?url', import: 'default' },
)

// 指定ファイル名に対応する教材画像のURLを取得する。
export function getLessonImageUrl(fileName?: string): string | undefined {
  if (!fileName) return undefined
  return lessonImages[`../assets/${fileName}`] ??
    lessonImages[`../assets/lessons/${fileName}`]
}

// 実行機能が受け取る Data URL に変換する。教材の画像だけに適用する。
export async function loadLessonImage(fileName: string): Promise<string> {
  const url = getLessonImageUrl(fileName)
  if (!url) throw new Error(`教材画像「${fileName}」がassets内に見つかりません。`)
  const response = await fetch(url)
  if (!response.ok) throw new Error(`教材画像「${fileName}」を読み込めませんでした。`)
  const extension = fileName.split('.').pop()?.toLowerCase()
  const mimeTypes: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', bmp: 'image/bmp' }
  const type = extension && mimeTypes[extension]
  if (!type) throw new Error('教材画像は PNG・JPEG・BMP 形式を使用してください。')
  const buffer = await response.arrayBuffer()
  if (!buffer.byteLength) throw new Error('教材画像が空です。')
  const blob = new Blob([buffer], { type })
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    // 読み込んだ画像がData URLの文字列なら返し、変換に失敗した場合はエラーにする。
    reader.onload = () => typeof reader.result === 'string'
      ? resolve(reader.result) : reject(new Error('教材画像の変換に失敗しました。'))
    // 画像の読み込みに失敗した場合はエラーにする。
    reader.onerror = () => reject(new Error('教材画像の読み込みに失敗しました。'))
    reader.readAsDataURL(blob)
  })
}
