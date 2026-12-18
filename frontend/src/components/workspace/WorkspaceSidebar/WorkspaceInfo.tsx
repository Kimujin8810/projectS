import WorkspaceManager from '../WorkspaceManager/WorkspaceManager'

type WorkspaceInfoProps = {
  title: string
  description: string
  onTitleChange: (value: string) => void
  onDescriptionChange: (value: string) => void
}

export default function WorkspaceInfo({
  title, description, onTitleChange, onDescriptionChange,
}: WorkspaceInfoProps) {
  // タイトルと説明の更新には既存の WorkspacePage の状態を使う。
  return (
    <WorkspaceManager title={title}>
      <label className="sidebar-field">
        ワークスペース名
        <input maxLength={200} required value={title}
          onChange={(event) => onTitleChange(event.target.value)} />
      </label>
      <label className="sidebar-field">
        説明・メモ
        <textarea maxLength={2000} value={description} placeholder="テキストを入力"
          onChange={(event) => onDescriptionChange(event.target.value)} />
      </label>
    </WorkspaceManager>
  )
}
