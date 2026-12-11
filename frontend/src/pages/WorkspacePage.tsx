import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  Panel,
  useNodesState,
  useEdgesState,
  addEdge,
} from '@xyflow/react'

import type {
  Connection,
  Edge,
  NodeTypes,
} from '@xyflow/react'

import ImageInputNode from
  '../components/nodes/ImageInputNode'

import ImageProcessNode from
  '../components/nodes/ImageProcessNode'

import type {
  AppNode,
  ImageInputNodeType,
  ImageProcessNodeType,
} from '../types/node.types'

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

  // 画像入力ノードの生成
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

  // 画像処理ノードの生成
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