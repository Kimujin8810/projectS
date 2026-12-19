// Sessions APIのフロー・パラメータ・画像レンダーを検証するテスト画面
import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'

import {
  CreateRender,
  CreateSession,
  DeleteSession,
  GetRenderFile,
} from '../api/v1/sessions/client'
import type {
  CreateRenderRequestType,
  CreateRenderResponseType,
  CreateSessionRequestType,
  CreateSessionResponseType,
} from '../shared/types/api.sessions.types'

type ParameterControl = {
  nodeId: string
  key: string
  label: string
  min: number
  max: number
  defaultValue: number
}

type WorkflowPreset = {
  id: string
  label: string
  description: string
  request: CreateSessionRequestType
  previewNodes: string[]
  nodeLabels: Record<string, string>
  controls: ParameterControl[]
}

const inputNode = { id: 'src', type: 'imageInput', params: {} }
const inputSpec = { src: { kind: 'upload' as const, field: 'file_a' } }
const outputFormat = { formatSourceInputId: 'src' }

const WORKFLOWS: WorkflowPreset[] = [
  {
    id: 'grayscale',
    label: 'グレイスケール',
    description: '入力画像をグレイスケールに変換します。',
    request: {
      workflow: {
        nodes: [inputNode, { id: 'grayscale', type: 'grayscale', params: {} }],
        edges: [{ from: 'src.image', to: 'grayscale.input' }],
        output: { source: 'grayscale.image', ...outputFormat },
      },
      inputs: inputSpec,
    },
    previewNodes: ['grayscale'],
    nodeLabels: { grayscale: 'グレイスケール' },
    controls: [],
  },
  {
    id: 'gaussian-blur',
    label: 'ガウシアンブラー',
    description: '入力画像をガウシアンブラーでぼかします。',
    request: {
      workflow: {
        nodes: [
          inputNode,
          {
            id: 'gaussian_blur',
            type: 'gaussian_blur',
            params: { blur_amount: 10 },
          },
        ],
        edges: [{ from: 'src.image', to: 'gaussian_blur.input' }],
        output: { source: 'gaussian_blur.image', ...outputFormat },
      },
      inputs: inputSpec,
    },
    previewNodes: ['gaussian_blur'],
    nodeLabels: { gaussian_blur: 'ガウシアンブラー' },
    controls: [
      {
        nodeId: 'gaussian_blur',
        key: 'blur_amount',
        label: 'ぼかし量',
        min: 0,
        max: 100,
        defaultValue: 10,
      },
    ],
  },
  {
    id: 'affine-transform',
    label: 'アフィン変換',
    description: '拡大縮小、回転、水平・垂直移動を組み合わせて変換します。',
    request: {
      workflow: {
        nodes: [
          inputNode,
          {
            id: 'affine_transform',
            type: 'affine_transform',
            params: { scale_percent: 100, angle: 0, tx: 0, ty: 0 },
          },
        ],
        edges: [{ from: 'src.image', to: 'affine_transform.input' }],
        output: { source: 'affine_transform.image', ...outputFormat },
      },
      inputs: inputSpec,
    },
    previewNodes: ['affine_transform'],
    nodeLabels: { affine_transform: 'アフィン変換' },
    controls: [
      { nodeId: 'affine_transform', key: 'scale_percent', label: '拡大率（%）', min: 1, max: 200, defaultValue: 100 },
      { nodeId: 'affine_transform', key: 'angle', label: '回転角度（度）', min: -360, max: 360, defaultValue: 0 },
      { nodeId: 'affine_transform', key: 'tx', label: '水平方向の移動量', min: -200, max: 200, defaultValue: 0 },
      { nodeId: 'affine_transform', key: 'ty', label: '垂直方向の移動量', min: -200, max: 200, defaultValue: 0 },
    ],
  },
  {
    id: 'threshold',
    label: '二値化',
    description: 'グレイスケール変換後に、指定した閾値で二値化します。',
    request: {
      workflow: {
        nodes: [
          inputNode,
          { id: 'grayscale', type: 'grayscale', params: {} },
          { id: 'threshold', type: 'threshold', params: { threshold: 128 } },
        ],
        edges: [
          { from: 'src.image', to: 'grayscale.input' },
          { from: 'grayscale.image', to: 'threshold.input' },
        ],
        output: { source: 'threshold.image', ...outputFormat },
      },
      inputs: inputSpec,
    },
    previewNodes: ['grayscale', 'threshold'],
    nodeLabels: { grayscale: 'グレイスケール', threshold: '二値化' },
    controls: [
      { nodeId: 'threshold', key: 'threshold', label: '二値化の閾値', min: 0, max: 255, defaultValue: 128 },
    ],
  },
  {
    id: 'edge',
    label: 'エッジ抽出',
    description: 'グレイスケール変換後に、Sobel法でエッジを抽出します。',
    request: {
      workflow: {
        nodes: [
          inputNode,
          { id: 'grayscale', type: 'grayscale', params: {} },
          { id: 'edge', type: 'edge_extraction', params: {} },
        ],
        edges: [
          { from: 'src.image', to: 'grayscale.input' },
          { from: 'grayscale.image', to: 'edge.input' },
        ],
        output: { source: 'edge.image', ...outputFormat },
      },
      inputs: inputSpec,
    },
    previewNodes: ['grayscale', 'edge'],
    nodeLabels: { grayscale: 'グレイスケール', edge: 'エッジ抽出' },
    controls: [],
  },
  {
    id: 'hough',
    label: 'ハフ変換',
    description: 'グレイスケール化してエッジを抽出した後、直線を検出します。',
    request: {
      workflow: {
        nodes: [
          inputNode,
          { id: 'grayscale', type: 'grayscale', params: {} },
          { id: 'edge', type: 'edge_extraction', params: {} },
          {
            id: 'hough',
            type: 'hough_transform',
            params: { rho: 1, theta: 1, threshold: 10, minLineLength: 10, maxLineGap: 10 },
          },
        ],
        edges: [
          { from: 'src.image', to: 'grayscale.input' },
          { from: 'grayscale.image', to: 'edge.input' },
          { from: 'edge.image', to: 'hough.input' },
        ],
        output: { source: 'hough.image', ...outputFormat },
      },
      inputs: inputSpec,
    },
    previewNodes: ['grayscale', 'edge', 'hough'],
    nodeLabels: {
      grayscale: 'グレイスケール',
      edge: 'エッジ抽出',
      hough: 'ハフ変換',
    },
    controls: [
      { nodeId: 'hough', key: 'threshold', label: 'ハフ変換の投票しきい値', min: 0, max: 200, defaultValue: 10 },
      { nodeId: 'hough', key: 'rho', label: '距離分解能', min: 1, max: 100, defaultValue: 1 },
      { nodeId: 'hough', key: 'theta', label: '角度分解能（度）', min: 1, max: 180, defaultValue: 1 },
      { nodeId: 'hough', key: 'minLineLength', label: '最小線分長', min: 0, max: 1000, defaultValue: 10 },
      { nodeId: 'hough', key: 'maxLineGap', label: '最大線分間隔', min: 0, max: 100, defaultValue: 10 },
    ],
  },
  {
    id: 'labeling',
    label: 'ラベリング',
    description: 'グレイスケール化と二値化を行ってから、連結領域を色分けします。',
    request: {
      workflow: {
        nodes: [
          inputNode,
          { id: 'grayscale', type: 'grayscale', params: {} },
          { id: 'threshold', type: 'threshold', params: { threshold: 128 } },
          { id: 'labeling', type: 'labeling', params: { threshold: 10 } },
        ],
        edges: [
          { from: 'src.image', to: 'grayscale.input' },
          { from: 'grayscale.image', to: 'threshold.input' },
          { from: 'threshold.image', to: 'labeling.input' },
        ],
        output: { source: 'labeling.image', ...outputFormat },
      },
      inputs: inputSpec,
    },
    previewNodes: ['grayscale', 'threshold', 'labeling'],
    nodeLabels: {
      grayscale: 'グレイスケール',
      threshold: '二値化',
      labeling: 'ラベリング',
    },
    controls: [
      { nodeId: 'threshold', key: 'threshold', label: '二値化の閾値', min: 0, max: 255, defaultValue: 128 },
      { nodeId: 'labeling', key: 'threshold', label: '近接色のしきい値', min: 0, max: 100, defaultValue: 10 },
    ],
  },
]

// 選択中のプリセットから各パラメータの初期値を生成する。
function getInitialParameters(preset: WorkflowPreset): Record<string, number> {
  return Object.fromEntries(
    preset.controls.map((control) => [
      `${control.nodeId}.${control.key}`,
      control.defaultValue,
    ]),
  )
}

// 画面のパラメータ値をノードID別のAPI送信形式に変換する。
function createParamsByNode(
  preset: WorkflowPreset,
  values: Record<string, number>,
): Record<string, Record<string, number>> {
  return preset.controls.reduce<Record<string, Record<string, number>>>(
    (paramsByNode, control) => {
      const nodeParams = paramsByNode[control.nodeId] ?? {}
      nodeParams[control.key] = values[`${control.nodeId}.${control.key}`]
      paramsByNode[control.nodeId] = nodeParams
      return paramsByNode
    },
    {},
  )
}

// セッションの生成・レンダー・停止とプレビューの表示を管理する。
export default function TestPage() {
  const [image, setImage] = useState<File | null>(null)
  const [preset, setPreset] = useState(WORKFLOWS[0])
  const [parameterValues, setParameterValues] = useState(() =>
    getInitialParameters(WORKFLOWS[0]),
  )
  const [session, setSession] = useState<CreateSessionResponseType | null>(null)
  const [render, setRender] = useState<CreateRenderResponseType | null>(null)
  const [imagePreviewUrl, setImagePreviewUrl] = useState('')
  const [previewUrls, setPreviewUrls] = useState<Record<string, string>>({})
  const [mode, setMode] = useState<'preview' | 'full'>('preview')
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isActive, setIsActive] = useState(false)
  const seqRef = useRef(0)
  const isActiveRef = useRef(false)
  const objectUrlsRef = useRef<string[]>([])

  // 画面が破棄されたとき、生成済みの画像URLを解放する。
  useEffect(() => {
    return () => objectUrlsRef.current.forEach(URL.revokeObjectURL)
  }, [])

  // 指定されたフローと設定でレンダーし、古い応答を除いて結果を反映する。
  const runRender = async (
    sessionId: string,
    selectedPreset: WorkflowPreset,
    values: Record<string, number>,
    renderMode: 'preview' | 'full',
  ) => {
    const seq = ++seqRef.current
    const request: CreateRenderRequestType = {
      seq,
      mode: renderMode,
      paramsByNode: createParamsByNode(selectedPreset, values),
      previewNodeIds: renderMode === 'preview' ? selectedPreset.previewNodes : [],
    }

    setIsSubmitting(true)
    setStatus(`${selectedPreset.label}を処理中...`)
    setError('')

    try {
      const response = await CreateRender(sessionId, request)
      if (seq !== seqRef.current) return

      const displayFiles = response.files.filter((file) =>
        renderMode === 'preview' ? file.kind === 'preview' : file.kind === 'output'
      )
      const displayBlobs = await Promise.all(
        displayFiles.map(async (file) => ({
          file,
          blob: await GetRenderFile(sessionId, response.renderId, file.id),
        })),
      )
      if (seq !== seqRef.current) return

      const nextPreviewUrls: Record<string, string> = {}
      for (const { file, blob } of displayBlobs) {
        const url = URL.createObjectURL(blob)
        objectUrlsRef.current.push(url)
        nextPreviewUrls[file.nodeId ?? 'output'] = url
      }

      setRender(response)
      setPreviewUrls(nextPreviewUrls)
      setStatus(`${selectedPreset.label}の処理が完了しました`)
    } catch (cause) {
      if (seq !== seqRef.current) return
      setError(cause instanceof Error ? cause.message : 'Renderに失敗しました')
      setStatus('')
    } finally {
      if (seq === seqRef.current) setIsSubmitting(false)
    }
  }

  // 選択したテストフローへ切り替え、パラメータと表示状態を初期化する。
  const selectWorkflow = (nextPreset: WorkflowPreset) => {
    if (nextPreset.id === preset.id || isActiveRef.current) return
    setPreset(nextPreset)
    setParameterValues(getInitialParameters(nextPreset))
    setSession(null)
    setRender(null)
    setPreviewUrls({})
    setError('')
    setStatus('')
  }

  // 入力画像と選択フローを送信して処理セッションを作成する。
  const createSession = async () => {
    if (!image || isActiveRef.current || isSubmitting) return

    isActiveRef.current = true
    setIsActive(true)
    setIsSubmitting(true)
    setError('')
    setStatus('セッションを作成しています...')
    setSession(null)
    setRender(null)
    setPreviewUrls({})
    seqRef.current += 1

    try {
      const created = await CreateSession(preset.request, image)
      if (!isActiveRef.current) {
        await DeleteSession(created.sessionId)
        setIsSubmitting(false)
        return
      }
      setSession(created)
      setStatus('セッションを作成しました。renderを実行します...')
      setIsSubmitting(false)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'セッション作成に失敗しました')
      setStatus('')
      isActiveRef.current = false
      setIsActive(false)
      setIsSubmitting(false)
    }
  }

  // 実行状態を解除して応答を無効化し、セッションを削除する。
  const stopSession = async () => {
    if (!isActiveRef.current) return
    isActiveRef.current = false
    setIsActive(false)
    setError('')
    setStatus('セッションを削除しています...')
    seqRef.current += 1

    const activeSession = session
    setSession(null)
    if (!activeSession) {
      setStatus('実行を停止しました')
      setIsSubmitting(false)
      return
    }

    setIsSubmitting(true)
    try {
      await DeleteSession(activeSession.sessionId)
      setStatus('実行を停止し、セッションを削除しました')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'セッション削除に失敗しました')
      setStatus('')
    } finally {
      setIsSubmitting(false)
    }
  }

  // セッション実行中にパラメータやレンダーモードが変更されたら再レンダーを予約する。
  useEffect(() => {
    if (!session) return
    const timer = window.setTimeout(() => {
      void runRender(session.sessionId, preset, parameterValues, mode)
    }, 25)
    return () => window.clearTimeout(timer)
    // runRender uses the explicit values passed here and seqRef for stale responses.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, preset, parameterValues, mode])

  return (
    <main style={{ maxWidth: 960, margin: '40px auto', padding: 24 }}>
      <h1>Sessions API テスト</h1>
      <p>画像を選び、試したい画像処理workflowを選択して実行します。</p>

      <section aria-labelledby="workflow-heading">
        <h2 id="workflow-heading">Workflowを選択</h2>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {WORKFLOWS.map((workflow) => (
            <button
              key={workflow.id}
              type="button"
              aria-pressed={preset.id === workflow.id}
              disabled={isActive}
              onClick={() => selectWorkflow(workflow)}
            >
              {workflow.label}
            </button>
          ))}
        </div>
        <p>{preset.description}</p>
        <ol aria-label="選択中workflowの処理順">
          {preset.previewNodes.map((nodeId) => (
            <li key={nodeId}>{preset.nodeLabels[nodeId]}</li>
          ))}
        </ol>
      </section>

      <label style={{ display: 'block', marginTop: 16 }}>
        入力画像（PNG / JPEG / BMP）
        <input
          type="file"
          accept="image/png,image/jpeg,image/bmp"
          disabled={isActive}
          onChange={(event) => {
            const selectedImage = event.target.files?.[0] ?? null
            setImage(selectedImage)
            if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl)
            const nextImageUrl = selectedImage
              ? URL.createObjectURL(selectedImage)
              : ''
            if (nextImageUrl) objectUrlsRef.current.push(nextImageUrl)
            setImagePreviewUrl(nextImageUrl)
            setSession(null)
            setRender(null)
            setPreviewUrls({})
            setError('')
            setStatus('')
          }}
        />
      </label>

      <div style={{ marginTop: 16 }}>
        <button
          type="button"
          onClick={isActive ? stopSession : createSession}
          disabled={(!isActive && !image) || (!isActive && isSubmitting)}
        >
          {isActive ? '実行停止' : '実行'}
        </button>
      </div>

      <fieldset disabled={!session} style={{ marginTop: 24 }}>
        <legend>Render設定</legend>
        {preset.controls.map((control) => {
          const key = `${control.nodeId}.${control.key}`
          const value = parameterValues[key] ?? control.defaultValue
          return (
            <label key={key} style={{ display: 'block', marginBottom: 12 }}>
              {control.label}: {value}
              <input
                type="range"
                min={control.min}
                max={control.max}
                value={value}
                onChange={(event) => {
                  setParameterValues((previous) => ({
                    ...previous,
                    [key]: Number(event.target.value),
                  }))
                }}
                style={{ display: 'block', width: '100%' }}
              />
            </label>
          )
        })}
        <label style={{ display: 'block', marginTop: 12 }}>
          実行モード:{' '}
          <select
            value={mode}
            onChange={(event) => setMode(event.target.value as 'preview' | 'full')}
          >
            <option value="preview">preview</option>
            <option value="full">full</option>
          </select>
        </label>
      </fieldset>

      {session && <p>sessionId: {session.sessionId}</p>}
      {status && <p role="status">{status}</p>}
      {error && <p role="alert">エラー: {error}</p>}

      {render && (
        <section aria-label="Render response">
          <h2>処理結果</h2>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 12,
              alignItems: 'start',
            }}
          >
            {imagePreviewUrl && (
              <figure style={{ width: 200, minWidth: 0, margin: 0 }}>
                <figcaption>入力画像</figcaption>
                <img
                  src={imagePreviewUrl}
                  alt="入力画像"
                  style={{
                    display: 'block',
                    width: '100%',
                    height: 150,
                    objectFit: 'contain',
                    background: '#eee',
                  }}
                />
              </figure>
            )}
            {(() => {
              const outputNodeId = preset.request.workflow.output.source.split('.')[0]
              const resultFile = mode === 'preview'
                ? render.files.find((file) => file.kind === 'preview' && file.nodeId === outputNodeId)
                : render.files.find((file) => file.kind === 'output')
              const resultUrl = resultFile
                ? previewUrls[resultFile.nodeId ?? 'output']
                : undefined

              return resultUrl ? (
                <figure style={{ width: 200, minWidth: 0, margin: 0 }}>
                  <figcaption>出力画像</figcaption>
                  <CrossfadeImage
                    src={resultUrl}
                    alt="処理結果画像"
                    style={{ width: '100%', height: 150, background: '#eee' }}
                    onTransitionEnd={revokeObjectUrl}
                  />
                </figure>
              ) : null
            })()}
          </div>
          <details style={{ marginTop: 16 }}>
            <summary>Render response JSON</summary>
            <pre>{JSON.stringify(render, null, 2)}</pre>
          </details>
        </section>
      )}
    </main>
  )
}

// 生成したオブジェクトURLを解放する。
function revokeObjectUrl(url: string) {
  URL.revokeObjectURL(url)
}

// 新しい画像のデコード後にプレビューを滑らかに切り替える。
function CrossfadeImage({
  src,
  alt,
  style,
  onTransitionEnd,
}: {
  src: string
  alt: string
  style?: CSSProperties
  onTransitionEnd: (previousUrl: string) => void
}) {
  const [displayedSrc, setDisplayedSrc] = useState(src)
  const [incomingSrc, setIncomingSrc] = useState('')
  const [fadeKey, setFadeKey] = useState(0)

  // 新しいプレビュー画像を先にデコードし、表示画像の切り替えを開始する。
  useEffect(() => {
    if (!src || src === displayedSrc) return

    let active = true
    const image = new Image()
    image.src = src
    void image.decode().then(() => {
      if (!active) return
      setIncomingSrc(src)
      setFadeKey((key) => key + 1)
      window.setTimeout(() => {
        if (!active) return
        onTransitionEnd(displayedSrc)
        setDisplayedSrc(src)
        setIncomingSrc('')
      }, 220)
    }).catch(() => {
      // Keep the displayed image if the incoming image cannot be decoded.
    })

    return () => {
      active = false
    }
  }, [src, displayedSrc, onTransitionEnd])

  return (
    <div style={{ position: 'relative', display: 'grid', ...style }}>
      <img
        src={displayedSrc}
        alt={alt}
        style={{
          gridArea: '1 / 1',
          display: 'block',
          width: '100%',
          height: '100%',
          objectFit: 'contain',
        }}
      />
      {incomingSrc && (
        <img
          key={fadeKey}
          src={incomingSrc}
          alt={alt}
          style={{
            gridArea: '1 / 1',
            display: 'block',
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            opacity: 0,
            animation: 'preview-crossfade-in 220ms ease-out forwards',
          }}
        />
      )}
      <style>{`@keyframes preview-crossfade-in { to { opacity: 1; } }`}</style>
    </div>
  )
}
