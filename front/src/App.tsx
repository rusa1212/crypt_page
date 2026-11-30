import { useRef, useState } from 'react'
import { decryptText, encryptText } from './crypto/encryption'
import './App.css'

type StatusKind = 'idle' | 'processing' | 'success' | 'error'

function getMissingInputMessage(
  mode: 'encrypt' | 'decrypt',
  text: string,
  password: string,
): string | null {
  if (!text) {
    return mode === 'encrypt'
      ? '암호화할 텍스트를 입력해 주세요.'
      : '복호화할 암호문을 입력해 주세요.'
  }

  if (!password) {
    return '비밀번호를 입력해 주세요.'
  }

  return null
}

function App() {
  const processingRef = useRef(false)
  const [mode, setMode] = useState<'encrypt' | 'decrypt'>('encrypt')
  const [text, setText] = useState('')
  const [password, setPassword] = useState('')
  const [result, setResult] = useState('')
  const [copyMessage, setCopyMessage] = useState('')
  const [status, setStatus] = useState<{
    kind: StatusKind
    message: string
  }>({ kind: 'idle', message: '' })

  const resetTransientState = () => {
    setResult('')
    setCopyMessage('')
    setStatus({ kind: 'idle', message: '' })
  }

  const handleModeChange = (nextMode: 'encrypt' | 'decrypt') => {
    setMode(nextMode)
    resetTransientState()
  }

  const handleTextChange = (value: string) => {
    setText(value)
    resetTransientState()
  }

  const handlePasswordChange = (value: string) => {
    setPassword(value)
    resetTransientState()
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (processingRef.current) {
      return
    }

    const missingInputMessage = getMissingInputMessage(mode, text, password)
    if (missingInputMessage) {
      setResult('')
      setCopyMessage('')
      setStatus({
        kind: 'error',
        message: missingInputMessage,
      })
      return
    }

    processingRef.current = true
    setResult('')
    setCopyMessage('')
    setStatus({ kind: 'processing', message: '처리 중입니다...' })

    try {
      const output =
        mode === 'encrypt'
          ? await encryptText(text, password)
          : await decryptText(text, password)

      setResult(output)
      setStatus({
        kind: 'success',
        message:
          mode === 'encrypt'
            ? '텍스트 암호화가 완료되었습니다.'
            : '암호문 복호화가 완료되었습니다.',
      })
    } catch (error) {
      setResult('')
      setCopyMessage('')
      setStatus({
        kind: 'error',
        message:
          error instanceof Error
            ? error.message
            : '처리 중 알 수 없는 오류가 발생했습니다.',
      })
    } finally {
      processingRef.current = false
    }
  }

  const handleCopy = async () => {
    if (!result) {
      return
    }

    setCopyMessage('')

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(result)
      } else {
        const temporaryInput = document.createElement('textarea')
        temporaryInput.value = result
        temporaryInput.setAttribute('readonly', '')
        temporaryInput.style.position = 'fixed'
        temporaryInput.style.opacity = '0'
        document.body.appendChild(temporaryInput)

        try {
          temporaryInput.select()

          if (!document.execCommand('copy')) {
            throw new Error('copy failed')
          }
        } finally {
          temporaryInput.remove()
        }
      }

      setCopyMessage('결과를 복사했습니다.')
    } catch {
      setCopyMessage('복사할 수 없습니다. 결과를 선택해 직접 복사해 주세요.')
    }
  }

  const handleClear = () => {
    setText('')
    setPassword('')
    setResult('')
    setCopyMessage('')
    setStatus({ kind: 'idle', message: '' })
  }

  return (
    <main className="crypt-page">
      <section className="tool-panel" aria-labelledby="page-title">
        <header className="page-header">
          <p className="eyebrow">Text encryption</p>
          <h1 id="page-title">텍스트 암호화 도구</h1>
          <p className="description">
            텍스트와 비밀번호로 암호화하거나 암호문을 복호화합니다.
          </p>
        </header>

        <form
          className="tool-form"
          onSubmit={handleSubmit}
        >
          <fieldset className="mode-fieldset">
            <legend>작업 선택</legend>
            <div className="mode-options">
              <label
                className={`mode-option ${mode === 'encrypt' ? 'is-active' : ''}`}
              >
                <input
                  type="radio"
                  name="mode"
                  value="encrypt"
                  checked={mode === 'encrypt'}
                  onChange={() => handleModeChange('encrypt')}
                  disabled={status.kind === 'processing'}
                />
                암호화
              </label>
              <label
                className={`mode-option ${mode === 'decrypt' ? 'is-active' : ''}`}
              >
                <input
                  type="radio"
                  name="mode"
                  value="decrypt"
                  checked={mode === 'decrypt'}
                  onChange={() => handleModeChange('decrypt')}
                  disabled={status.kind === 'processing'}
                />
                복호화
              </label>
            </div>
          </fieldset>

          <div className="field-group">
            <label htmlFor="text-input">
              {mode === 'encrypt' ? '암호화할 텍스트' : '복호화할 암호문'}
            </label>
            <textarea
              id="text-input"
              value={text}
              onChange={(event) => handleTextChange(event.target.value)}
              aria-describedby="text-input-help"
              placeholder={
                mode === 'encrypt'
                  ? '암호화할 텍스트를 입력하세요'
                  : '복호화할 암호문을 붙여넣으세요'
              }
              rows={7}
              spellCheck={false}
              disabled={status.kind === 'processing'}
            />
            <span id="text-input-help" className="visually-hidden">
              암호화할 평문 또는 복호화할 암호문을 입력합니다.
            </span>
          </div>

          <div className="field-group">
            <label htmlFor="password-input">비밀번호</label>
            <input
              id="password-input"
              type="password"
              value={password}
              onChange={(event) => handlePasswordChange(event.target.value)}
              placeholder="비밀번호를 입력하세요"
              autoComplete="off"
              disabled={status.kind === 'processing'}
            />
          </div>

          <button
            className="execute-button"
            type="submit"
            disabled={status.kind === 'processing'}
          >
            {status.kind === 'processing'
              ? '처리 중...'
              : mode === 'encrypt'
                ? '텍스트 암호화'
                : '암호문 복호화'}
          </button>

          {status.kind !== 'idle' && (
            <p
              className={`status-message status-${status.kind}`}
              role={status.kind === 'error' ? 'alert' : 'status'}
              aria-live={status.kind === 'error' ? 'assertive' : 'polite'}
              aria-atomic="true"
            >
              {status.message}
            </p>
          )}

          <section className="result-section" aria-labelledby="result-title">
            <div className="result-header">
              <label id="result-title" htmlFor="result-output">
                결과
              </label>
              <div className="result-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={handleCopy}
                  disabled={!result || status.kind === 'processing'}
                >
                  복사
                </button>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={handleClear}
                  disabled={
                    status.kind === 'processing' ||
                    (!text &&
                      !password &&
                      !result &&
                      !copyMessage)
                  }
                >
                  지우기
                </button>
              </div>
            </div>
            <textarea
              id="result-output"
              className="result-output"
              value={result}
              readOnly
              rows={7}
              placeholder="실행 결과가 여기에 표시됩니다."
              aria-describedby="result-status"
            />
            {copyMessage && (
              <p className="copy-message" role="status" aria-live="polite">
                {copyMessage}
              </p>
            )}
            <span id="result-status" className="visually-hidden">
              {status.kind === 'success'
                ? '결과가 생성되었습니다.'
                : status.kind === 'error'
                  ? '오류가 발생했습니다.'
                  : '결과가 없습니다.'}
            </span>
          </section>
        </form>

        <aside className="security-note" aria-label="암호화 처리 안내">
          <h2>처리 방식 안내</h2>
          <p>
            AES-GCM-256과 PBKDF2-HMAC-SHA-256(600,000회)을 사용하며,
            암호화와 복호화는 모두 이 브라우저 안에서 처리됩니다.
            입력한 텍스트와 비밀번호는 서버로 전송하거나 저장하지 않습니다.
          </p>
          <p>
            비밀번호는 길고 추측하기 어렵게 사용해 주세요.
            브라우저 확장 프로그램이나 악성코드로부터는 완전히 보호할 수 없으며,
            민감한 데이터 사용 전 별도 보안 검토가 필요합니다.
          </p>
        </aside>
      </section>
    </main>
  )
}

export default App
