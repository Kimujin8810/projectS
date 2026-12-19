// 教材画像を利用した作業画面用サンプル画像候補の設定
import type { SampleImage } from '@/shared/contexts/SampleImagesContext'
import { getLessonImageUrl, loadLessonImage } from './lessonAssets'

// 同じ画像を使う教材は代表の1枚だけを掲載する。
const catalog = [
    { file: 'binarization-input.png', name: '明るさの違う図形', hint: '二値化' },
    { file: 'edge-extraction-input.png', name: '白黒の図形', hint: 'エッジ抽出' },
    { file: 'hue-input.png', name: 'カラフルな図形', hint: '色相・彩度の調整' },
    { file: 'grayscale-input.png', name: '人物写真', hint: 'グレースケール・コントラスト' },
    { file: 'line-input.png', name: '立体パズル', hint: '直線の検出' },
]

// 一覧は画像URLで表示し、挿入時に選択した1枚をData URLに変換する。
export const sampleImages: SampleImage[] = catalog.flatMap(({ file, name, hint }) => {
    const url = getLessonImageUrl(file)
    if (!url) return []
    // 利用可能な画像を候補に追加し、選択された画像の読み込み関数を設定する。
    return [{ id: file, name, hint, url, load: () => loadLessonImage(file) }]
})
