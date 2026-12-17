import { useState } from 'react'
import { useReactFlow } from '@xyflow/react'

import type { Edge } from '@xyflow/react'

import {
  CreateWorkspace,
  UpdateWorkspace,
} from '@/api/v1/workspaces/client'

import { createWorkspaceRequest } from '@/services/workspaceSerializer'

import type { AppNode } from '@/types/node.types'
import type { UpdateWorkspaceResponseType } from '@/types/api.db.types'

type WorkspaceInfoProps = {
  title: string
  description: string
  onTitleChange: (value: string) => void
  onDescriptionChange: (value: string) => void
}

function WorkspaceInfo({
  title,
  description,
  onTitleChange,
  onDescriptionChange,
}: WorkspaceInfoProps) {
  //React Flowの情報取得
  const flow = useReactFlow<AppNode, Edge>()

  // 保存済みワークスペースの情報
  const [savedWorkspace, setSavedWorkspace] =
    useState<UpdateWorkspaceResponseType | null>(null)

  // isSaving：現在保存処理を実行しているかどうか
  // message：保存成功や保存失敗など、ユーザーに表示するメッセージを管理
  const [isSaving, setIsSaving] = useState(false)
  const [message, setMessage] = useState('')

  // ワークスペースの保存
  const handleSave = async () => {
    if (isSaving) return

    if (!title.trim()) {
      setMessage('ワークスペース名を入力してください。')
      return
    }

    setIsSaving(true)
    setMessage('')

    try {
      // 保存用データの作成
      const request = createWorkspaceRequest(
        title,
        description,
        flow.toObject(),
      )

      // 新規保存または上書き保存
      const result = savedWorkspace
        ? await UpdateWorkspace(savedWorkspace.id, {
          ...request,
          revision: savedWorkspace.revision,
        })
        : await CreateWorkspace(request)

      // 次回の上書き保存に使用する情報を保持
      setSavedWorkspace({
        id: result.id,
        revision: result.revision,
      })

      setMessage('ワークスペースを保存しました。')
    } catch {
      setMessage('ワークスペースの保存に失敗しました。')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <section className="sidebar-section">
      <h2>ワークスペース情報</h2>

      <label className="sidebar-field">
        ワークスペース名

        <input
          type="text"
          value={title}
          onChange={(event) => {
            onTitleChange(event.target.value)
            setMessage('')
          }}
          placeholder="ワークスペース名を入力"
          maxLength={200}
          disabled={isSaving}
          required
        />
      </label>

      <label className="sidebar-field">
        説明・メモ

        <textarea
          value={description}
          onChange={(event) => {
            onDescriptionChange(event.target.value)
            setMessage('')
          }}
          placeholder="画像処理の目的や作業内容を記述してください"
          maxLength={2000}
          disabled={isSaving}
        />
      </label>

      <button
        type="button"
        className="sidebar-node-button"
        disabled={isSaving}
        onClick={handleSave}
      >
        {isSaving ? '保存中…' : 'ワークスペースを保存'}
      </button>

      {message && (
        <div role="status">
          {message}
        </div>
      )}
    </section>
  )
}

export default WorkspaceInfo