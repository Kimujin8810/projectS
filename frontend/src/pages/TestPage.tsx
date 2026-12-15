import { useEffect, useRef, useState } from 'react'
const TIME = 150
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
} from '../types/api.sessions.types'

const SESSION_REQUEST: CreateSessionRequestType = {
  workflow: {
    nodes: [
      { id: 'src', type: 'imageInput', params: {} },
      { id: 'grayscale', type: 'grayscale', params: {} },
      { id: 'threshold', type: 'threshold', params: { threshold: 128 } },
      { id: 'edge', type: 'edge_extraction', params: {} },
    ],
    edges: [
      { from: 'src.image', to: 'grayscale.input' },
      { from: 'grayscale.image', to: 'threshold.input' },
      { from: 'threshold.image', to: 'edge.input' },
    ],
    output: {
      source: 'edge.image',
      formatSourceInputId: 'src',
    },
  },
  inputs: {
    src: { kind: 'upload', field: 'file_a' },
  },
}

export default function TestPage() {
  const [image, setImage] = useState<File | null>(null)
  const [session, setSession] =
    useState<CreateSessionResponseType | null>(null)
  const [render, setRender] =
    useState<CreateRenderResponseType | null>(null)
  const [previewUrls, setPreviewUrls] = useState<Record<string, string>>({})
  const [threshold, setThreshold] = useState(128)
  const [mode, setMode] = useState<'preview' | 'full'>('preview')
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isActive, setIsActive] = useState(false)
  const seqRef = useRef(0)
  const isActiveRef = useRef(false)
  const objectUrlsRef = useRef<string[]>([])

  useEffect(() => {
    return () => {
      objectUrlsRef.current.forEach(URL.revokeObjectURL)
    }
  }, [])

  const runRender = async (
    sessionId: string,
    value: number,
    renderMode: 'preview' | 'full',
  ) => {
    const seq = ++seqRef.current
    const request: CreateRenderRequestType = {
      seq,
      mode: renderMode,
      paramsByNode: { threshold: { threshold: value } },
      previewNodeIds: renderMode === 'preview'
        ? ['grayscale', 'threshold', 'edge']
        : [],
    }

    setIsSubmitting(true)
    setStatus(`閾値 ${value} で処理中...`)
    setError('')

    try {
      const response = await CreateRender(sessionId, request)
      if (seq !== seqRef.current) return

      const previewFiles = renderMode === 'preview'
        ? response.files.filter((file) => file.kind === 'preview')
        : []
      const previewBlobs = await Promise.all(
        previewFiles.map(async (file) => ({
          file,
          blob: await GetRenderFile(sessionId, response.renderId, file.id),
        })),
      )
      if (seq !== seqRef.current) {
        return
      }
      const nextPreviewUrls: Record<string, string> = {}
      for (const { file, blob: previewBlob } of previewBlobs) {
        if (file.nodeId) {
          const url = URL.createObjectURL(previewBlob)
          objectUrlsRef.current.push(url)
          nextPreviewUrls[file.nodeId] = url
        }
      }

      setRender(response)
      setPreviewUrls(nextPreviewUrls)
      setStatus(`閾値 ${value} の処理が完了しました`)
    } catch (cause) {
      if (seq !== seqRef.current) return
      setError(cause instanceof Error ? cause.message : 'Renderに失敗しました')
      setStatus('')
    } finally {
      if (seq === seqRef.current) setIsSubmitting(false)
    }
  }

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
      const created = await CreateSession(SESSION_REQUEST, image)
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

  useEffect(() => {
    if (!session) return
    const timer = window.setTimeout(() => {
      void runRender(session.sessionId, threshold, mode)
    }, TIME)
    return () => window.clearTimeout(timer)
    // runRender reads only explicit arguments and seqRef, so session/control changes
    // are the only dependencies needed for scheduling a new render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, threshold, mode])

  return (
    <main style={{ maxWidth: 720, margin: '40px auto', padding: 24 }}>
      <h1>Sessions API テスト</h1>
      <p>画像をセッションに登録し、設定を変えてrender requestを送ります。</p>

      <label style={{ display: 'block' }}>
        入力画像（PNG / JPEG / BMP）
        <input
          type="file"
          accept="image/png,image/jpeg,image/bmp"
          onChange={(event) => {
            setImage(event.target.files?.[0] ?? null)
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
        <label style={{ display: 'block' }}>
          閾値: {threshold}
          <input
            type="range"
            min="0"
            max="255"
            value={threshold}
            onChange={(event) => setThreshold(Number(event.target.value))}
            style={{ display: 'block', width: '100%' }}
          />
        </label>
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
          <h2>Render response</h2>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              gap: 16,
              alignItems: 'start',
            }}
          >
            {render.files
              .filter((file) => file.kind === 'preview')
              .map((file) => (
                <figure key={file.nodeId ?? file.id} style={{ minWidth: 0, margin: 0 }}>
                <figcaption>
                  {file.nodeId === 'grayscale'
                    ? 'グレイスケール'
                    : file.nodeId === 'threshold'
                      ? '二値化'
                      : 'エッジ抽出'}
                </figcaption>
                {previewUrls[file.nodeId ?? ''] && (
                  <CrossfadeImage
                    src={previewUrls[file.nodeId ?? '']}
                    alt={`${file.nodeId} preview`}
                    style={{ maxWidth: '100%' }}
                    onTransitionEnd={revokeObjectUrl}
                  />
                )}
              </figure>
              ))}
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

function revokeObjectUrl(url: string) {
  URL.revokeObjectURL(url)
}

function CrossfadeImage({
  src,
  alt,
  style,
  onTransitionEnd,
}: {
  src: string
  alt: string
  style?: React.CSSProperties
  onTransitionEnd: (previousUrl: string) => void
}) {
  const [displayedSrc, setDisplayedSrc] = useState(src)
  const [incomingSrc, setIncomingSrc] = useState('')
  const [fadeKey, setFadeKey] = useState(0)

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
        style={{ gridArea: '1 / 1', display: 'block', width: '100%', height: 'auto' }}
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
            height: 'auto',
            opacity: 0,
            animation: 'preview-crossfade-in 220ms ease-out forwards',
          }}
        />
      )}
      <style>{`@keyframes preview-crossfade-in { to { opacity: 1; } }`}</style>
    </div>
  )
}
