import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { FaRegTrashAlt } from "react-icons/fa";
import { FaStop } from "react-icons/fa";
import { RiLoader2Fill } from "react-icons/ri";
import { BiSolidRightArrow } from "react-icons/bi";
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
import type { Connection, Edge, NodeProps, NodeTypes, OnEdgesChange, OnNodesChange } from '@xyflow/react'

import { WorkspaceDocumentContext } from '@/contexts/WorkspaceDocumentContext'
import { useWorkspaceDocument } from '@/hooks/workspace/useWorkspaceDocument'
import WorkspaceBlocker from '@/components/workspace/WorkspaceManager/WorkspaceBlocker'
import operationsJson from '@/config/operations.json'
import ImageInputNode from '@/components/nodes/ImageInputNode'
import ImageProcessNode from '@/components/nodes/ImageProcessNode'
import WorkspaceSidebar from '@/components/workspace/WorkspaceSidebar'
import { WorkspaceContext, useWorkspace } from '@/contexts/WorkspaceContext'
import { getLiveFlowError, startLiveFlow } from '@/services/liveFlowExecutor'
import type { LiveFlowRun } from '@/services/liveFlowExecutor'
import type { AppNode, ImageInputNodeType, ImageProcessNodeData, ImageProcessNodeType } from '@/types/node.types'
import type { OperationCatalog, OperationDefinition } from '@/types/operation.types'

import '@xyflow/react/dist/style.css'
import '@/styles/workspace.css'
import '@/styles/node-delete.css'
import '@/styles/workspace-layout.css'
import '@/styles/workspace-run-panel.css'

const { operations } = operationsJson as OperationCatalog

function NodeWithDeleteButton({ nodeId, children }: { nodeId: string; children: ReactNode }) {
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
  const [runError, setRunError] = useState('')
  const [renderDetail, setRenderDetail] = useState('')
  const [failedNodeIds, setFailedNodeIds] = useState<ReadonlySet<string>>(() => new Set())

  const runningRef = useRef(false)
  const stoppingRef = useRef(false)
  const liveRunRef = useRef<LiveFlowRun | null>(null)
  const hasSelectedNodes = nodes.some((node) => node.selected)

  // ドキュメントの入れ替え時だけキャンバス全体を更新し、前の実行状態を消す。
  const document = useWorkspaceDocument({
    title: workspaceTitle,
    description: workspaceDescription,
    nodes,
    edges,
    running: isRunning || isStopping,
    replace: (next) => {
      setWorkspaceTitle(next.title)
      setWorkspaceDescription(next.description)
      setNodes(next.nodes)
      setEdges(next.edges)
      setRunError('')
      setRenderDetail('')
      setFailedNodeIds(new Set())
    },
  })

  const displayNodes = useMemo(() => {
    if (failedNodeIds.size === 0) return nodes

    return nodes.map((node) => {
      if (node.type !== 'imageInput' || !failedNodeIds.has(node.id)) return node

      return {
        ...node,
        style: { ...node.style, outline: '2px solid #ff0000', borderRadius: 8 },
      }
    })
  }, [nodes, failedNodeIds])

  useEffect(() => {
    liveRunRef.current?.update(nodes)
  }, [nodes])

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
        position: { x: 50, y: 50 + previous.length * 30 },
        dragHandle: '.node-header',
        data: { label: '画像入力', imageBase64: '' },
      }
      return [...previous, newNode]
    })
  }

  const addProcessNode = (operation: OperationDefinition) => {
    if (runningRef.current) return

    const id = crypto.randomUUID()
    const paramValues = Object.fromEntries(
      Object.entries(operation.params).map(([key, param]) => [key, String(param.default)])
    )

    setNodes((previous) => {
      const newNode: ImageProcessNodeType = {
        id,
        type: 'imageProcess',
        position: { x: 400, y: 50 + previous.length * 30 },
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
      if (runningRef.current || ids.length === 0) return

      const deletedIds = new Set(ids)
      setNodes((previous) => previous.filter((node) => !deletedIds.has(node.id)))
      setEdges((previous) => previous.filter(
        (edge) => !deletedIds.has(edge.source) && !deletedIds.has(edge.target)
      ))
    },
    [setNodes, setEdges]
  )

  const deleteNode = useCallback((id: string) => deleteNodesByIds([id]), [deleteNodesByIds])

  const deleteSelectedNodes = () => {
    deleteNodesByIds(nodes.filter((node) => node.selected).map((node) => node.id))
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
          if (change.type !== 'dimensions') changes.remove(change)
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

      setNodes((previous) => previous.map((node) => {
        if (node.id !== id || node.type !== 'imageInput') return node
        return { ...node, data: { ...node.data, imageBase64 } }
      }))
    },
    [setNodes]
  )

  const updateProcessNode = useCallback(
    (id: string, data: Partial<ImageProcessNodeData>) => {
      setNodes((previous) => previous.map((node) => {
        if (node.id !== id || node.type !== 'imageProcess') return node
        return { ...node, data: { ...node.data, ...data } }
      }))
    },
    [setNodes]
  )

  const setParameterValue = useCallback(
    (id: string, key: string, value: string) => {
      setNodes((previous) => previous.map((node) => {
        if (node.id !== id || node.type !== 'imageProcess') return node

        return {
          ...node,
          data: {
            ...node.data,
            paramValues: { ...node.data.paramValues, [key]: value },
          },
        }
      }))
    },
    [setNodes]
  )

  const stopLiveFlow = async () => {
    const run = liveRunRef.current
    if (!run) return

    liveRunRef.current = null
    runningRef.current = false
    stoppingRef.current = true
    setIsRunning(false)
    setIsStopping(true)

    setNodes((previous) => previous.map((node) => {
      if (node.type !== 'imageProcess') return node
      if (node.data.status !== 'running' && node.data.status !== 'waiting') return node

      const nextStatus = node.data.imageBase64 ? 'success' : 'idle'
      return { ...node, data: { ...node.data, status: nextStatus } }
    }))

    try {
      await run.stop()
    } catch {
      setRunError((previous) =>
        previous
          ? `${previous} セッションの削除にも失敗しました。`
          : 'セッションの削除に失敗しました。'
      )
    } finally {
      stoppingRef.current = false
      setIsStopping(false)
    }
  }

  const showRunError = (message: string, nodeIds: readonly string[]) => {
    const affected = new Set(nodeIds)
    setRunError(message)
    setFailedNodeIds(affected)

    if (affected.size === 0) return

    setNodes((previous) => previous.map((node) => {
      if (node.type !== 'imageProcess' || !affected.has(node.id)) return node

      return {
        ...node,
        data: { ...node.data, status: 'error', error: message },
      }
    }))
  }

  const handleExecute = () => {
    if (stoppingRef.current) return

    if (runningRef.current) {
      void stopLiveFlow()
      return
    }

    setRunError('')
    setRenderDetail('')
    setFailedNodeIds(new Set())
    setNodes((previous) => previous.map((node) => {
      if (node.type !== 'imageProcess' || node.data.status !== 'error') return node

      const status = node.data.imageBase64 ? 'success' : 'idle'
      return { ...node, data: { ...node.data, status, error: '' } }
    }))

    try {
      liveRunRef.current = startLiveFlow(nodes, edges, {
        updateProcessNode,
        onStatus: setRenderDetail,
        onError: (message, nodeIds) => {
          showRunError(message, nodeIds)
          void stopLiveFlow()
        },
      })

      runningRef.current = true
      setIsRunning(true)
      setNodes((previous) => previous.map((node) => ({ ...node, selected: false, dragging: false })))
      setEdges((previous) => previous.map((edge) => ({ ...edge, selected: false })))
    } catch (error) {
      const { message, nodeIds } = getLiveFlowError(error)
      showRunError(message, nodeIds)
    }
  }

  const executeLabel = isStopping ? <RiLoader2Fill /> : isRunning ? <FaStop /> : <BiSolidRightArrow />
  const processNodes = nodes.filter(
    (node): node is ImageProcessNodeType => node.type === 'imageProcess'
  )
  const failedNode = processNodes.find((node) => node.data.status === 'error')
  const visibleError = runError || (failedNode
    ? `${failedNode.data.label}：${failedNode.data.error || '画像処理に失敗しました。'}`
    : '')
  const isProcessing = isRunning && processNodes.some(
    (node) => node.data.status === 'waiting' || node.data.status === 'running'
  )
  const isComplete = processNodes.length > 0 && processNodes.every(
    (node) => node.data.status === 'success'
  )
  const statusText = isProcessing ? '処理中…' : isComplete ? '処理完了' : ''

  return (
    <WorkspaceContext.Provider value={{ isRunning, setInputImage, setParameterValue, deleteNode }}>
      <WorkspaceBlocker document={document} />
      <div className="workspace-layout" inert={!document.ready || document.busy}>
        <WorkspaceDocumentContext.Provider value={document}>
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
        </WorkspaceDocumentContext.Provider>

        <div className="workspace">
          <ReactFlow<AppNode, Edge>
            nodes={displayNodes}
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
            viewport={document.viewport}
            onViewportChange={document.setViewport}
          >
            <Panel position="top-right" className="workspace-run-panel">
              <div className="workspace-execution-panel">
                <div className="node-toolbar">
                  <button
                    type="button"
                    className="execute-button"
                    onClick={handleExecute}
                    disabled={isStopping}
                    title={isStopping ? '実行停止中' : isRunning ? '実行中' : '実行'}
                  >
                    {executeLabel}
                  </button>
                  <button type="button" className="delete-button" onClick={deleteSelectedNodes} disabled={isRunning || !hasSelectedNodes} title={'選択したノードを削除'}>
                    <FaRegTrashAlt />
                  </button>
                </div>
              </div>
            </Panel>

            {(visibleError || statusText) && (
              <Panel position="top-left" className="workspace-run-panel">
                <div className="workspace-execution-panel">
                  {visibleError ? (
                    <div className="execution-message workspace-run-status workspace-run-error" role="alert">
                      {visibleError}
                    </div>
                  ) : (
                    <div
                      className={`execution-message workspace-run-status ${isProcessing ? 'workspace-run-processing' : 'workspace-run-complete'
                        }`}
                      role="status"
                      title={isComplete ? renderDetail : undefined}
                    >
                      {statusText}
                    </div>
                  )}
                </div>
              </Panel>
            )}

            <Background gap={20} size={1} />
            <Controls showInteractive={false} />
            <MiniMap />
          </ReactFlow>
        </div>
      </div>
    </WorkspaceContext.Provider>
  )
}
