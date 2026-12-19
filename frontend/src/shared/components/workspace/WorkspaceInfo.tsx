// ワークスペース情報の表示・編集
import WorkspaceManager from './WorkspaceManager/WorkspaceManager'

type WorkspaceInfoProps = {
  title: string
  description: string
  onTitleChange: (value: string) => void
  onDescriptionChange: (value: string) => void
}

// ワークスペース名と説明の入力欄を管理UI内に表示する。
export default function WorkspaceInfo({
  title, description, onTitleChange, onDescriptionChange,
}: WorkspaceInfoProps) {
  // タイトルと説明の更新は親から受け取った変更関数を使用する。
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
