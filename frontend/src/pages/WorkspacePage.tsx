// React Flowの機能の読み込み
import {
  ReactFlow, // ノードエディター全体
  Background, // 作業領域の背景
  Controls, // 拡大・縮小・表示位置調整
  MiniMap, // 作業領域の縮小表示
  Panel, // 操作ボタンなどを配置する領域
  useNodesState, // ノードの状態管理
  useEdgesState, // 接続線の状態管理
  addEdge, // 接続線の追加
} from '@xyflow/react'
// React Flowが提供する型
import type {
  Connection, // ノード同士を接続する際の情報
  Edge, // 生成された接続線のデータ構造
  NodeTypes, //カスタムノードの登録情報
} from '@xyflow/react'
// コンポーネントの読み込み
import ImageInputNode from
  '../components/nodes/ImageInputNode'

import ImageProcessNode from
  '../components/nodes/ImageProcessNode'

import type {
  AppNode,
  ImageInputNodeType,
  ImageProcessNodeType,
} from '../types/node.types'
// cssの読み込み
import '@xyflow/react/dist/style.css'
import '../styles/workspace.css'

// カスタムノードの登録
const nodeTypes: NodeTypes = {
  imageInput: ImageInputNode,
  imageProcess: ImageProcessNode,
}

export default function WorkspacePage() {

  // ノードの状態管理
  const [nodes, setNodes, onNodesChange] =
    useNodesState<AppNode>([])

  // 接続線の状態管理
  const [edges, setEdges, onEdgesChange] =
    useEdgesState<Edge>([])

  // 画像入力ノードの生成(「画像入力」内の編集)
  const addImageNode = () => {

    const id = crypto.randomUUID()

    setNodes((previous) => {

      const newNode: ImageInputNodeType = {
        id,
        type: 'imageInput',

        position: {
          x: 50,
          y: 50 + previous.length * 30,
        },

        dragHandle: '.node-header',

        data: {
          label: '画像入力',
          imageBase64: '',
        },
      }

      return [...previous, newNode]
    })
  }

  // 画像処理ノードの生成(「画像処理」内の編集)
  const addProcessNode = () => {

    const id = crypto.randomUUID()

    setNodes((previous) => {

      const newNode: ImageProcessNodeType = {
        id,
        type: 'imageProcess',

        position: {
          x: 400,
          y: 50 + previous.length * 30,
        },

        dragHandle: '.node-header',

        data: {
          label: '画像処理',
          processName: 'edge_extraction',
          imageBase64: '',
        },
      }

      return [...previous, newNode]
    })
  }

  // ノード間の接続
  const onConnect = (connection: Connection) => {

    setEdges((previous) =>
      addEdge(
        {
          ...connection,
          animated: true,
        },
        previous
      )
    )
  }

  return (
    <div className="workspace">

      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        fitView
      >

        <Panel position="top-left">

          <div className="node-toolbar">

            <button
              type="button"
              onClick={addImageNode}
            >
              ＋ 画像入力
            </button>

            <button
              type="button"
              onClick={addProcessNode}
            >
              ＋ 画像処理
            </button>

          </div>

        </Panel>

        <Background gap={20} size={1} />

        <Controls />

        <MiniMap />

      </ReactFlow>

    </div>
  )
}