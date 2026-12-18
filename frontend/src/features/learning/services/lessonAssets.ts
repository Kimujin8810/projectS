// ビルド時に解決できるよう、教材画像のパスは静的に登録する。
const lessonImages: Record<string, string> = {
  'binarization-input.png': new URL('../assets/lessons/binarization-input.png', import.meta.url).href,
  'binarization-output.png': new URL('../assets/lessons/binarization-output.png', import.meta.url).href,
  'edge-extraction-input.png': new URL('../assets/lessons/edge-extraction-input.png', import.meta.url).href,
  'edge-extraction-output.png': new URL('../assets/lessons/edge-extraction-output.png', import.meta.url).href,
  'grayscale-input.png': new URL('../assets/lessons/grayscale-input.png', import.meta.url).href,
  'grayscale-output.png': new URL('../assets/lessons/grayscale-output.png', import.meta.url).href,
  'contrast-input.png': new URL('../assets/lessons/contrast-input.png', import.meta.url).href,
  'contrast-output.png': new URL('../assets/lessons/contrast-output.png', import.meta.url).href,
  'hue-input.png': new URL('../assets/lessons/hue-input.png', import.meta.url).href,
  'hue-output.png': new URL('../assets/lessons/hue-output.png', import.meta.url).href,
  'line-input.png': new URL('../assets/lessons/line-input.png', import.meta.url).href,
  'line-output.png': new URL('../assets/lessons/line-output.png', import.meta.url).href,
  'saturation-input.png': new URL('../assets/lessons/saturation-input.png', import.meta.url).href,
  'saturation-output.png': new URL('../assets/lessons/saturation-output.png', import.meta.url).href,
  'lightness-input.png': new URL('../assets/lessons/lightness-input.png', import.meta.url).href,
  'lightness-output.png': new URL('../assets/lessons/lightness-output.png', import.meta.url).href,
}

export function getLessonImageUrl(fileName?: string): string | undefined {
  return fileName && Object.hasOwn(lessonImages, fileName) ? lessonImages[fileName] : undefined
}

// 実行機能が受け取る Data URL に変換する。教材の画像だけに適用する。
export async function loadLessonImage(fileName: string): Promise<string> {
  const url = getLessonImageUrl(fileName)
  if (!url) throw new Error(`教材画像「${fileName}」が登録されていません。`)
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
    reader.onload = () => typeof reader.result === 'string'
      ? resolve(reader.result) : reject(new Error('教材画像の変換に失敗しました。'))
    reader.onerror = () => reject(new Error('教材画像の読み込みに失敗しました。'))
    reader.readAsDataURL(blob)
  })
}
