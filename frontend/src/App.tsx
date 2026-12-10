import { useState } from 'react'
import { ImageProcessRequest } from './types/api/apiClient'
import type {
  ImageProcessRequestType,
  ImageProcessResponseType,
} from './types/api/api.types'

function App() {
  const [base64, setBase64] = useState('')
  const [result, setResult] = useState<ImageProcessResponseType | null>(null)
  const [error, setError] = useState('')

  const handleImageChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = () => setBase64(reader.result as string)
    reader.readAsDataURL(file)
  }

  const handleProcess = async () => {
    if (!base64) return

    const requestData: ImageProcessRequestType = {
      imageBase64: base64,
      processName: 'edge_extraction',
      arguments: [],
    }

    try {
      setError('')
      const response = await ImageProcessRequest(requestData)
      setResult(response)
    } catch {
      setError('画像処理APIの呼び出しに失敗しました')
    }
  }

  return (
    <>
      <input type="file" accept="image/*" onChange={handleImageChange} />
      {base64 && <textarea value={base64} readOnly />}
      <button type="button" onClick={handleProcess} disabled={!base64}>
        画像を処理
      </button>
      {error && <p>{error}</p>}
      {result && (
        <>
          <p>{result.condition}</p>
          <img
            src={result.imageBase64.startsWith('data:')
              ? result.imageBase64
              : `data:image/jpeg;base64,${result.imageBase64}`}
            alt={`${result.processName} result`}
          />
        </>
      )}
    </>
  )
}

export default App
