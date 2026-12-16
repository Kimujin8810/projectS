// ワークスペースの状態管理と画面表示
import operationsJson from '../config/operations.json'

import type {
  OperationCatalog,
  OperationDefinition,
} from '../types/operation.types'

import { useState, useRef, useCallback } from 'react'
import type { ReactNode } from 'react'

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
  NodeProps,
  OnNodesChange,
  OnEdgesChange,
} from '@xyflow/react'

import ImageInputNode from '../components/nodes/ImageInputNode'
import ImageProcessNode from '../components/nodes/ImageProcessNode'
import WorkspaceSidebar from '../components/workspace/WorkspaceSidebar'

import type {
  AppNode,
  ImageInputNodeType,
  ImageProcessNodeType,
  ImageProcessNodeData,
} from '../types/node.types'

import {
  WorkspaceContext,
  useWorkspace,
} from '../contexts/WorkspaceContext'

import { executeFlow } from '../services/flowExecutor'

import '@xyflow/react/dist/style.css'
import '../styles/workspace.css'
import '../styles/node-delete.css'
import '../styles/workspace-layout.css'

// 画像処理定義
const operationCatalog = operationsJson as OperationCatalog
const operations = operationCatalog.operations

// 削除ボタン付きノードのプロパティ
type NodeWithDeleteButtonProps = {
  nodeId: string
  children: ReactNode
}

// 削除ボタン付きノードの共通コンポーネント
function NodeWithDeleteButton({
  nodeId,
  children,
}: NodeWithDeleteButtonProps) {
  const { isRunning, deleteNode } = useWorkspace()

  return (
    <div className="node-with-delete">
      {/* 既存のノード */}
      {children}

      {/* ノード削除ボタン */}
      <button
        type="button"
        className="node-delete-button nodrag nopan"
        title="このノードを削除"
        aria-label="このノードを削除"
        disabled={isRunning}
        onPointerDown={(event) => {
          event.stopPropagation()
        }}
        onMouseDown={(event) => {
          event.stopPropagation()
        }}
        onClick={(event) => {
          event.stopPropagation()
          deleteNode(nodeId)
        }}
      >
        ×
      </button>
    </div>
  )
}

// 削除ボタン付き画像入力ノード
function DeletableImageInputNode(
  props: NodeProps<ImageInputNodeType>
) {
  return (
    <NodeWithDeleteButton nodeId={props.id}>
      <ImageInputNode {...props} />
    </NodeWithDeleteButton>
  )
}

// 削除ボタン付き画像処理ノード
function DeletableImageProcessNode(
  props: NodeProps<ImageProcessNodeType>
) {
  return (
    <NodeWithDeleteButton nodeId={props.id}>
      <ImageProcessNode {...props} />
    </NodeWithDeleteButton>
  )
}

// カスタムノードの登録
const nodeTypes: NodeTypes = {
  imageInput: DeletableImageInputNode,
  imageProcess: DeletableImageProcessNode,
}

export default function WorkspacePage() {
  // ワークスペース情報
  const [workspaceTitle, setWorkspaceTitle] =
    useState('無題のワークスペース')

  const [workspaceDescription, setWorkspaceDescription] =
    useState('')

  // ノード管理
  const [nodes, setNodes, onNodesChange] =
    useNodesState<AppNode>([])

  // 接続線管理
  const [edges, setEdges, onEdgesChange] =
    useEdgesState<Edge>([])

  // 一括実行状態
  const [isRunning, setIsRunning] = useState(false)
  const runningRef = useRef(false)

  // 実行結果メッセージ
  const [message, setMessage] = useState('')

  // 選択されているノードが存在するか
  const hasSelectedNodes = nodes.some((node) => node.selected)

  // 画像入力ノードの生成
  const addImageNode = () => {
    if (runningRef.current) return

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
  const addProcessNode = (operation: OperationDefinition) => {
    if (runningRef.current) return

    const id = crypto.randomUUID()

    // パラメータの初期値を生成
    const paramValues = Object.fromEntries(
      Object.entries(operation.params).map(([key, param]) => [
        key,
        String(param.default),
      ])
    )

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
          label: operation.label,
          processName: operation.type,
          operation,
          paramValues,
          imageBase64: '',
          status: 'idle',
          error: '',
        },
      }

      return [...previous, newNode]
    })
  }

  // 指定されたIDのノードを削除
  const deleteNodesByIds = useCallback(
    (ids: string[]) => {
      if (runningRef.current) return

      const deletedNodeIds = new Set(ids)

      if (deletedNodeIds.size === 0) return

      // 対象ノードを削除
      setNodes((previous) =>
        previous.filter((node) => !deletedNodeIds.has(node.id))
      )

      // 対象ノードに接続するエッジを削除
      setEdges((previous) =>
        previous.filter(
          (edge) =>
            !deletedNodeIds.has(edge.source) &&
            !deletedNodeIds.has(edge.target)
        )
      )
    },
    [setNodes, setEdges]
  )

  // 個別ノードの削除
  const deleteNode = useCallback(
    (id: string) => {
      deleteNodesByIds([id])
    },
    [deleteNodesByIds]
  )

  // 選択されたノードの一括削除
  const deleteSelectedNodes = () => {
    const selectedNodeIds = nodes
      .filter((node) => node.selected)
      .map((node) => node.id)

    deleteNodesByIds(selectedNodeIds)
  }

  // ノード間の接続
  const onConnect = useCallback(
    (connection: Connection) => {
      if (runningRef.current) return

      setEdges((previous) => addEdge(connection, previous))
    },
    [setEdges]
  )

  // ノード操作の制限
  const handleNodesChange: OnNodesChange<AppNode> = useCallback(
    (changes) => {
      if (runningRef.current) {
        for (const change of changes.toArray()) {
          // サイズの自動計測だけ許可
          if (change.type !== 'dimensions') {
            changes.remove(change)
          }
        }
      }

      onNodesChange(changes)
    },
    [onNodesChange]
  )

  // 接続線操作の制限
  const handleEdgesChange: OnEdgesChange<Edge> = useCallback(
    (changes) => {
      if (runningRef.current) return

      onEdgesChange(changes)
    },
    [onEdgesChange]
  )

  // ノード・接続線の削除前チェック
  const onBeforeDelete = useCallback(
    async () => !runningRef.current,
    []
  )

  // 入力画像の更新
  const setInputImage = useCallback(
    (id: string, imageBase64: string) => {
      if (runningRef.current) return

      setNodes((previous) =>
        previous.map((node) => {
          if (
            node.id !== id ||
            node.type !== 'imageInput'
          ) {
            return node
          }

          return {
            ...node,
            data: {
              ...node.data,
              imageBase64,
            },
          }
        })
      )
    },
    [setNodes]
  )

  // 画像処理ノードのデータ更新
  const updateProcessNode = useCallback(
    (id: string, data: Partial<ImageProcessNodeData>) => {
      setNodes((previous) =>
        previous.map((node) => {
          if (
            node.id !== id ||
            node.type !== 'imageProcess'
          ) {
            return node
          }

          return {
            ...node,
            data: {
              ...node.data,
              ...data,
            },
          }
        })
      )
    },
    [setNodes]
  )

  // パラメータの更新
  const setParameterValue = useCallback(
    (id: string, key: string, value: string) => {
      // 一括実行中も変更可能
      setNodes((previous) =>
        previous.map((node) => {
          if (
            node.id !== id ||
            node.type !== 'imageProcess'
          ) {
            return node
          }

          return {
            ...node,
            data: {
              ...node.data,
              paramValues: {
                ...node.data.paramValues,
                [key]: value,
              },
            },
          }
        })
      )
    },
    [setNodes]
  )

  // 一括実行
  const handleExecute = async () => {
    if (runningRef.current) return

    // 操作をロック
    runningRef.current = true
    setIsRunning(true)
    setMessage('画像処理を実行しています...')

    try {
      // 実行開始時のデータを複製
      const snapshotNodes = structuredClone(nodes)
      const snapshotEdges = structuredClone(edges)

      // ノードの選択状態を解除
      setNodes((previous) =>
        previous.map((node) => ({
          ...node,
          selected: false,
          dragging: false,
        }))
      )

      // エッジの選択状態を解除
      setEdges((previous) =>
        previous.map((edge) => ({
          ...edge,
          selected: false,
        }))
      )

      // 画像処理フローの一括実行
      await executeFlow(
        snapshotNodes,
        snapshotEdges,
        updateProcessNode
      )

      setMessage('すべての画像処理が完了しました')
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : '一括実行に失敗しました'
      )
    } finally {
      // 操作制限を解除
      runningRef.current = false
      setIsRunning(false)
    }
  }

  return (
    <WorkspaceContext.Provider
      value={{
        isRunning,
        setInputImage,
        setParameterValue,
        deleteNode,
      }}
    >
      <div className="workspace-layout">
        {/* 左側のサイドバー */}
        <WorkspaceSidebar
          title={workspaceTitle}
          description={workspaceDescription}
          operations={operations}
          isRunning={isRunning}
          onTitleChange={setWorkspaceTitle}
          onDescriptionChange={setWorkspaceDescription}
          onAddImageNode={addImageNode}
          onAddProcessNode={addProcessNode}
        />

        {/* 中央の作業領域 */}
        <div className="workspace">
          <ReactFlow<AppNode, Edge>
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            onNodesChange={handleNodesChange}
            onEdgesChange={handleEdgesChange}
            onConnect={onConnect}
            onBeforeDelete={onBeforeDelete}
            nodesDraggable={!isRunning}
            nodesConnectable={!isRunning}
            elementsSelectable={!isRunning}
            edgesReconnectable={!isRunning}
            nodesFocusable={!isRunning}
            edgesFocusable={!isRunning}
            disableKeyboardA11y={isRunning}
            deleteKeyCode={
              isRunning ? null : ['Backspace', 'Delete']
            }
            selectionKeyCode={isRunning ? null : 'Shift'}
            fitView
          >
            {/* 右上の操作領域 */}
            <Panel position="top-right">
              <div className="workspace-execution-panel">
                <div className="node-toolbar">
                  {/* 選択ノードの一括削除 */}
                  <button
                    type="button"
                    className="delete-button"
                    onClick={deleteSelectedNodes}
                    disabled={isRunning || !hasSelectedNodes}
                  >
                    選択ノードを削除
                  </button>

                  {/* 一括実行 */}
                  <button
                    type="button"
                    className="execute-button"
                    onClick={handleExecute}
                    disabled={isRunning}
                  >
                    {isRunning ? '処理中...' : '▶ 一括実行'}
                  </button>
                </div>

                {/* 実行結果メッセージ */}
                {message && (
                  <div className="execution-message">
                    {message}
                  </div>
                )}
              </div>
            </Panel>

            <Background gap={20} size={1} />
            <Controls showInteractive={false} />
            <MiniMap />
          </ReactFlow>
        </div>
      </div>
    </WorkspaceContext.Provider>
  )
}
