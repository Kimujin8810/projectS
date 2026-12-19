import { createContext } from 'react'

export type SampleImage = {
    id: string
    name: string
    hint: string
    url: string
    load: () => Promise<string>
}

// 作業画面だけが候補を渡す。教材画面ではボタンを表示しない。
export const SampleImagesContext = createContext<readonly SampleImage[]>([])