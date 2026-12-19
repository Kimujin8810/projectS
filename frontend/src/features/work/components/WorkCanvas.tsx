// キャンバスの管理
import type { ReactNode } from 'react'
import { FaRegTrashAlt, FaStop } from 'react-icons/fa'
import { RiLoader2Fill } from 'react-icons/ri'
import { BiSolidRightArrow } from 'react-icons/bi'
import { Background, Controls, MiniMap, Panel, ReactFlow } from '@xyflow/react'
import type { Edge, NodeProps, NodeTypes } from '@xyflow/react'
import ImageInputNode from './nodes/ImageInputNode'
import ImageProcessNode from './nodes/ImageProcessNode'
import { useWorkspace } from '../contexts/WorkspaceContext'
import { useWork } from '../contexts/WorkControllerContext'
import type { AppNode, ImageInputNodeType, ImageProcessNodeType } from '@/shared/types/node.types'
import '@xyflow/react/dist/style.css'
import '../styles/workspace.css'
import '../styles/node-delete.css'
import '../styles/work-layout.css'
import '../styles/work-theme.css'
import '../styles/workspace-run-panel.css'

// 各ブロックに削除ボタンを追加し、実行中は削除を無効にする。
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

// 画像入力ノードを削除ボタン付きで表示する。
function DeletableImageInputNode(props: NodeProps<ImageInputNodeType>) {
  return (
    <NodeWithDeleteButton nodeId={props.id}>
      <ImageInputNode {...props} />
    </NodeWithDeleteButton>
  )
}

// 画像処理ノードを削除ボタン付きで表示する。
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

// React Flowのキャンバス、実行・停止操作、接続・状態表示を構成する。
export default function WorkCanvas() {
  const {
    document, displayNodes, edges, isRunning, isStopping, hasSelectedNodes,
    handleNodesChange, handleEdgesChange, onConnect, onBeforeDelete,
    handleExecute, deleteSelectedNodes, visibleError, statusText,
    isProcessing, isComplete, renderDetail,
  } = useWork()
  const executeLabel = isStopping ? <RiLoader2Fill /> : isRunning ? <FaStop /> : <BiSolidRightArrow />

  return (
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
  )
}
