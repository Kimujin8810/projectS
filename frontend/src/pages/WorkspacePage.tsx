// ワークスペースの状態管理と画面表示
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'

import {
  addEdge,
  Background,
  Controls,
  MiniMap,
  Panel,
  ReactFlow,
  useEdgesState,
  useNodesState,
} from '@xyflow/react'
import type {
  Connection,
  Edge,
  NodeProps,
  NodeTypes,
  OnEdgesChange,
  OnNodesChange,
} from '@xyflow/react'

import ImageInputNode from '@/components/nodes/ImageInputNode'
import ImageProcessNode from '@/components/nodes/ImageProcessNode'
import WorkspaceSidebar from '@/components/workspace/WorkspaceSidebar'
import operationsJson from '@/config/operations.json'
import { WorkspaceContext, useWorkspace } from '@/contexts/WorkspaceContext'
import { startLiveFlow } from '@/services/liveFlowExecutor'
import type { LiveFlowRun } from '@/services/liveFlowExecutor'
import type {
  AppNode,
  ImageInputNodeType,
  ImageProcessNodeData,
  ImageProcessNodeType,
} from '@/types/node.types'
import type {
  OperationCatalog,
  OperationDefinition,
} from '@/types/operation.types'

import '@xyflow/react/dist/style.css'
import '@/styles/workspace.css'
import '@/styles/node-delete.css'
import '@/styles/workspace-layout.css'

// 画像処理定義
const operationCatalog = operationsJson as OperationCatalog
const operations = operationCatalog.operations

type NodeWithDeleteButtonProps = {
  nodeId: string
  children: ReactNode
}

function NodeWithDeleteButton({
  nodeId,
  children,
}: NodeWithDeleteButtonProps) {
  const { isRunning, deleteNode } = useWorkspace()

  return (
    <div className="node-with-delete">
      {children}

      <button
        type="button"
        className="node-delete-button nodrag nopan"
        title="このノードを削除"
        aria-label="このノードを削除"
        disabled={isRunning}
        onPointerDown={(event) => event.stopPropagation()}
        onMouseDown={(event) => event.stopPropagation()}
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

function DeletableImageInputNode(props: NodeProps<ImageInputNodeType>) {
  return (
    <NodeWithDeleteButton nodeId={props.id}>
      <ImageInputNode {...props} />
    </NodeWithDeleteButton>
  )
}

function DeletableImageProcessNode(props: NodeProps<ImageProcessNodeType>) {
  return (
    <NodeWithDeleteButton nodeId={props.id}>
      <ImageProcessNode {...props} />
    </NodeWithDeleteButton>
  )
}

const nodeTypes: NodeTypes = {
  imageInput: DeletableImageInputNode,
  imageProcess: DeletableImageProcessNode,
}

export default function WorkspacePage() {
  const [workspaceTitle, setWorkspaceTitle] = useState('無題のワークスペース')
  const [workspaceDescription, setWorkspaceDescription] = useState('')

  const [nodes, setNodes, onNodesChange] = useNodesState<AppNode>([])
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([])

  const [isRunning, setIsRunning] = useState(false)
  const [isStopping, setIsStopping] = useState(false)
  const [message, setMessage] = useState('')

  const runningRef = useRef(false)
  const stoppingRef = useRef(false)
  const liveRunRef = useRef<LiveFlowRun | null>(null)

  const hasSelectedNodes = nodes.some((node) => node.selected)

  // 実行中のセッションに、変更後のパラメータを渡す。
  useEffect(() => {
    liveRunRef.current?.update(nodes)
  }, [nodes])

  // ページを離れる場合もセッションを停止する。
  useEffect(() => {
    return () => {
      const run = liveRunRef.current
      liveRunRef.current = null
      runningRef.current = false
      void run?.stop().catch(() => undefined)
    }
  }, [])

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

  const addProcessNode = (operation: OperationDefinition) => {
    if (runningRef.current) return

    const id = crypto.randomUUID()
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

  const deleteNodesByIds = useCallback(
    (ids: string[]) => {
      if (runningRef.current) return

      const deletedNodeIds = new Set(ids)
      if (deletedNodeIds.size === 0) return

      setNodes((previous) =>
        previous.filter((node) => !deletedNodeIds.has(node.id))
      )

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

  const deleteNode = useCallback(
    (id: string) => {
      deleteNodesByIds([id])
    },
    [deleteNodesByIds]
  )

  const deleteSelectedNodes = () => {
    const selectedNodeIds = nodes
      .filter((node) => node.selected)
      .map((node) => node.id)

    deleteNodesByIds(selectedNodeIds)
  }

  const onConnect = useCallback(
    (connection: Connection) => {
      if (runningRef.current) return

      setEdges((previous) => addEdge(connection, previous))
    },
    [setEdges]
  )

  const handleNodesChange: OnNodesChange<AppNode> = useCallback(
    (changes) => {
      if (runningRef.current) {
        for (const change of changes.toArray()) {
          // 実行中も、ノードのサイズ計測は許可する。
          if (change.type !== 'dimensions') {
            changes.remove(change)
          }
        }
      }

      onNodesChange(changes)
    },
    [onNodesChange]
  )

  const handleEdgesChange: OnEdgesChange<Edge> = useCallback(
    (changes) => {
      if (runningRef.current) return

      onEdgesChange(changes)
    },
    [onEdgesChange]
  )

  const onBeforeDelete = useCallback(async () => !runningRef.current, [])

  const setInputImage = useCallback(
    (id: string, imageBase64: string) => {
      if (runningRef.current) return

      setNodes((previous) =>
        previous.map((node) => {
          if (node.id !== id || node.type !== 'imageInput') return node

          return {
            ...node,
            data: { ...node.data, imageBase64 },
          }
        })
      )
    },
    [setNodes]
  )

  const updateProcessNode = useCallback(
    (id: string, data: Partial<ImageProcessNodeData>) => {
      setNodes((previous) =>
        previous.map((node) => {
          if (node.id !== id || node.type !== 'imageProcess') return node

          return {
            ...node,
            data: { ...node.data, ...data },
          }
        })
      )
    },
    [setNodes]
  )

  const setParameterValue = useCallback(
    (id: string, key: string, value: string) => {
      setNodes((previous) =>
        previous.map((node) => {
          if (node.id !== id || node.type !== 'imageProcess') return node

          return {
            ...node,
            data: {
              ...node.data,
              paramValues: { ...node.data.paramValues, [key]: value },
            },
          }
        })
      )
    },
    [setNodes]
  )

  const stopLiveFlow = async (status: string) => {
    const run = liveRunRef.current
    if (!run) return

    // 停止直後から、パラメータ変更をセッションに渡さない。
    liveRunRef.current = null
    runningRef.current = false
    stoppingRef.current = true
    setIsRunning(false)
    setIsStopping(true)
    setMessage(status)

    setNodes((previous) =>
      previous.map((node) => {
        if (node.type !== 'imageProcess') return node
        if (node.data.status !== 'running' && node.data.status !== 'waiting') {
          return node
        }

        const nextStatus = node.data.imageBase64 ? 'success' : 'idle'
        return { ...node, data: { ...node.data, status: nextStatus } }
      })
    )

    try {
      await run.stop()
    } catch {
      setMessage(`${status} セッションの削除に失敗しました。`)
    } finally {
      stoppingRef.current = false
      setIsStopping(false)
    }
  }

  const handleExecute = () => {
    if (stoppingRef.current) return

    if (runningRef.current) {
      void stopLiveFlow('実行を停止しました。')
      return
    }

    try {
      liveRunRef.current = startLiveFlow(nodes, edges, {
        updateProcessNode,
        onStatus: setMessage,
        onError: (error) => {
          void stopLiveFlow(error)
        },
      })

      runningRef.current = true
      setIsRunning(true)

      setNodes((previous) =>
        previous.map((node) => ({
          ...node,
          selected: false,
          dragging: false,
        }))
      )

      setEdges((previous) =>
        previous.map((edge) => ({
          ...edge,
          selected: false,
        }))
      )
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : '実行を開始できませんでした'
      )
    }
  }

  const executeLabel = isStopping
    ? '停止処理中…'
    : isRunning
      ? '■ 実行停止'
      : '▶ 実行'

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
            deleteKeyCode={isRunning ? null : ['Backspace', 'Delete']}
            selectionKeyCode={isRunning ? null : 'Shift'}
            fitView
          >
            <Panel position="top-right">
              <div className="workspace-execution-panel">
                <div className="node-toolbar">
                  <button
                    type="button"
                    className="delete-button"
                    onClick={deleteSelectedNodes}
                    disabled={isRunning || !hasSelectedNodes}
                  >
                    選択ノードを削除
                  </button>

                  <button
                    type="button"
                    className="execute-button"
                    onClick={handleExecute}
                    disabled={isStopping}
                  >
                    {executeLabel}
                  </button>
                </div>

                {message && (
                  <div className="execution-message" role="status">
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