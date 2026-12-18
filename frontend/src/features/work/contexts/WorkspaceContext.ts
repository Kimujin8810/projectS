// 実行状態の更新
import {
    createContext,
    useContext,
} from 'react'

type WorkspaceContextType = {
    // 一括実行状態
    isRunning: boolean
    // 入力画像の更新
    setInputImage: (
        id: string,
        imageBase64: string
    ) => void

    // パラメータの更新
    setParameterValue: (
        id: string,
        key: string,
        value: string
    ) => void

    // ノードの削除
    deleteNode: (
        id: string
    ) => void
}

export const WorkspaceContext =
    createContext<WorkspaceContextType | null>(null)

export function useWorkspace() {
    const context = useContext(WorkspaceContext)
    if (!context) {
        throw new Error(
            'WorkspaceContextが設定されていません'
        )
    }
    return context
}