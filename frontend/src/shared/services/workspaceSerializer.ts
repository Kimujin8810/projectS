// ワークスペースの保存用データを作成
// 画面上のデータからDBへの保存に必要な情報だけを抽出し、Workspace APIが受け取れる形式に変換する処理を担当

import type {
    Edge, // React Flowの接続情報の型
    ReactFlowJsonObject, // React Flowから取得したノード、接続情報、表示領域をまとめたデータの型
} from '@xyflow/react'

import { embeddedModules, moduleOf } from '@/shared/services/modules/workspace'
import type { AppNode } from '@/shared/types/node.types'
import type { CreateWorkspaceRequestType } from '@/shared/types/api.db.types'

// ノード１つ分の保存用データを作成
function serializeNode(node: AppNode) {
    if (node.type === 'imageProcess') {
        const custom = moduleOf(node)
        return {
            ...(custom ? { moduleRef: custom.moduleRef } : {}),
            id: node.id,
            type: node.data.operation.type,
            params: node.data.paramValues,
        }
    }

    return {
        id: node.id,
        type: 'imageInput',
        params: {},
    }
}

// ノード同士の接続情報の保存用データを作成
function serializeEdge(edge: Edge) {
    return {
        id: edge.id,
        // どのノードからどのノードへ接続されているか
        source: edge.source,
        target: edge.target,
        //  接続されている入出力端子
        sourceHandle: edge.sourceHandle,
        targetHandle: edge.targetHandle,
    }
}

// ワークスペースの保存用データを作成
export function createWorkspaceRequest(
    title: string,
    description: string,
    flow: ReactFlowJsonObject<AppNode, Edge>,
): CreateWorkspaceRequestType {
    const { nodes, edges, viewport } = flow

    // ノードと接続情報
    const graph = {
        ...embeddedModules(nodes),
        nodes: nodes.map(serializeNode),
        edges: edges.map(serializeEdge),
    }

    // ノードの配置と表示領域
    const layout = {
        positions: nodes.map((node) => ({
            id: node.id,
            position: node.position,
        })),
        viewport,
    }

    return {
        title: title.trim(),
        description,
        graph,
        layout,
    }
}
