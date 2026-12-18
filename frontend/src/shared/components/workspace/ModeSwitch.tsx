import type { WorkspaceMode } from '@/shared/types/workspace.types'
import '@/shared/styles/mode-switch.css'

type Props = { mode: WorkspaceMode; onModeChange: (mode: WorkspaceMode) => void }

export default function ModeSwitch({ mode, onModeChange }: Props) {
  return (
    <div className="workspace-mode-switch" role="group" aria-label="表示モード">
      <button type="button" aria-pressed={mode === 'work'} onClick={() => onModeChange('work')}>作業</button>
      <button type="button" aria-pressed={mode === 'learn'} onClick={() => onModeChange('learn')}>学習</button>
    </div>
  )
}
