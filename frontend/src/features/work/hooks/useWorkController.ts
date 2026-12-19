import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { addEdge, NodeChangeset, useEdgesState, useNodesState } from '@xyflow/react'
import type { Connection, Edge, OnEdgesChange, OnNodesChange } from '@xyflow/react'
import { useWorkspaceDocument } from '@/shared/hooks/workspace/useWorkspaceDocument'
import { getLiveFlowError, startModuleFlow } from '../services/moduleLiveFlow'
import type { LiveFlowRun } from '../services/liveFlowExecutor'
import type { AppNode, ImageInputNodeType, ImageProcessNodeData, ImageProcessNodeType } from '@/shared/types/node.types'
import type { OperationDefinition } from '@/shared/types/operation.types'
import type { LessonLoader, WorkspaceScope } from '@/shared/types/workspace.types'

// 作業データと処理セッションは画面切替に関係なく保持する。
export function useWorkController(loadLesson: LessonLoader, scope: WorkspaceScope = 'work') {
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
  }, loadLesson, scope)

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
      // 実行中は、プレビュー更新によるサイズ変更だけを反映する。
      onNodesChange(runningRef.current
        ? new NodeChangeset<AppNode>(changes.getByType('dimensions'))
        : changes)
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
      liveRunRef.current = startModuleFlow(nodes, edges, {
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

  return {
    workspaceTitle, setWorkspaceTitle, workspaceDescription, setWorkspaceDescription,
    document, displayNodes, edges, isRunning, isStopping, hasSelectedNodes,
    addImageNode, addProcessNode, deleteSelectedNodes, onConnect,
    handleNodesChange, handleEdgesChange, onBeforeDelete, handleExecute,
    visibleError, statusText, isProcessing, isComplete, renderDetail,
    nodeActions: { isRunning, setInputImage, setParameterValue, deleteNode },
  }
}

export type WorkController = ReturnType<typeof useWorkController>