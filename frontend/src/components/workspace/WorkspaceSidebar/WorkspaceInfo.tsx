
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
  return (
    <section className="sidebar-section">
      <h2>ワークスペース情報</h2>

      <label className="sidebar-field">
        ワークスペース名

        <input
          type="text"
          value={title}
          onChange={(event) => onTitleChange(event.target.value)}
          placeholder="ワークスペース名を入力"
          required
        />
      </label>

      <label className="sidebar-field">
        説明・メモ

        <textarea
          value={description}
          onChange={(event) => onDescriptionChange(event.target.value)}
          placeholder="画像処理の目的や作業内容を記述してください"
        />
      </label>
    </section>

  )
}

export default WorkspaceInfo;
