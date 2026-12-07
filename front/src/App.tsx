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
  const importFileInputRef = useRef<HTMLInputElement>(null)
  const [mode, setMode] = useState<'encrypt' | 'decrypt'>('encrypt')
  const [text, setText] = useState('')
  const [password, setPassword] = useState('')
  const [isPasswordVisible, setIsPasswordVisible] = useState(false)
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

  const handleExportFile = () => {
    if (mode !== 'encrypt' || !result) {
      return
    }

    try {
      const file = new Blob([result], { type: 'application/json;charset=utf-8' })
      const downloadUrl = URL.createObjectURL(file)
      const link = document.createElement('a')
      link.href = downloadUrl
      link.download = 'crypt-page-ciphertext.json'
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000)
      setStatus({
        kind: 'success',
        message: '암호문 파일 저장을 시작했습니다.',
      })
    } catch {
      setStatus({
        kind: 'error',
        message: '암호문 파일을 저장하지 못했습니다.',
      })
    }
  }

  const handleImportFile = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const input = event.currentTarget
    const file = input.files?.[0]
    input.value = ''

    if (!file) {
      return
    }

    setResult('')
    setCopyMessage('')
    setStatus({ kind: 'processing', message: '파일을 읽는 중입니다...' })

    try {
      const importedText = await file.text()
      if (!importedText.trim()) {
        throw new Error('선택한 파일이 비어 있습니다.')
      }

      setMode('decrypt')
      setText(importedText)
      setStatus({
        kind: 'success',
        message:
          '파일 내용을 입력란에 불러왔습니다. 암호문 형식은 복호화할 때 확인됩니다.',
      })
    } catch (error) {
      setStatus({
        kind: 'error',
        message:
          error instanceof Error
            ? `암호문 파일을 읽지 못했습니다: ${error.message}`
            : '암호문 파일을 읽지 못했습니다.',
      })
    }
  }

  const handleClear = () => {
    setText('')
    setPassword('')
    setIsPasswordVisible(false)
    setResult('')
    setCopyMessage('')
    if (importFileInputRef.current) {
      importFileInputRef.current.value = ''
    }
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
            <div className="file-actions">
              <input
                ref={importFileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportFile}
                aria-hidden="true"
                hidden
              />
              <button
                className="secondary-button"
                type="button"
                onClick={() => importFileInputRef.current?.click()}
                disabled={status.kind === 'processing'}
              >
                암호문 파일 가져오기
              </button>
            </div>
            <span id="text-input-help" className="visually-hidden">
              암호화할 평문 또는 복호화할 암호문을 입력합니다.
            </span>
          </div>

          <div className="field-group">
            <label htmlFor="password-input">비밀번호</label>
            <div className="password-input-wrapper">
              <input
                id="password-input"
                type={isPasswordVisible ? 'text' : 'password'}
                value={password}
                onChange={(event) => handlePasswordChange(event.target.value)}
                placeholder="비밀번호를 입력하세요"
                autoComplete="off"
                disabled={status.kind === 'processing'}
              />
              <button
                className="password-visibility-button"
                type="button"
                aria-controls="password-input"
                aria-pressed={isPasswordVisible}
                onClick={() => setIsPasswordVisible((visible) => !visible)}
                disabled={status.kind === 'processing'}
              >
                {isPasswordVisible ? '숨기기' : '표시'}
              </button>
            </div>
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
                {mode === 'encrypt' && (
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={handleExportFile}
                    disabled={!result || status.kind === 'processing'}
                  >
                    파일 저장
                  </button>
                )}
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

        <details className="help-panel">
          <summary>암호화 방식과 사용 방법 알아보기</summary>
          <div className="help-content">
            <section>
              <h2>암호화는 어떻게 동작하나요?</h2>
              <p>
                입력한 비밀번호로 PBKDF2-HMAC-SHA-256 키를 만들고, 그 키로
                AES-GCM-256 암호화를 수행합니다. 비밀번호 자체는 암호문에
                들어가지 않습니다. 암호문에는 복호화에 필요한 알고리즘 정보와
                임의 salt, IV가 함께 포함됩니다.
              </p>
            </section>
            <section>
              <h2>복호화하려면 무엇이 필요한가요?</h2>
              <p>
                암호문과 암호화할 때 사용한 비밀번호가 모두 필요합니다.
                암호문을 붙여 넣거나 JSON 파일로 가져온 뒤 비밀번호를 입력하고
                복호화를 실행하세요. 비밀번호를 잊으면 암호문을 복구할 수
                없습니다.
              </p>
            </section>
            <section>
              <h2>암호문 파일은 어떻게 다루나요?</h2>
              <p>
                파일 저장은 현재 암호화 결과를 JSON 파일로 내보냅니다. 파일
                가져오기는 내용을 복호화 입력란에 불러올 뿐이며, 실제 형식
                확인과 복호화는 실행 버튼을 눌렀을 때 진행됩니다. 암호문 파일과
                비밀번호는 별도로 안전하게 보관하세요.
              </p>
            </section>
            <section>
              <h2>사용 시 주의할 점</h2>
              <p>
                암호문을 가진 사람은 비밀번호 후보를 오프라인으로 추측할 수
                있으므로 길고 추측하기 어려운 비밀번호를 사용하세요. 브라우저
                확장 프로그램, 악성코드 또는 변조된 웹페이지로부터 입력을
                완전히 보호하지는 못합니다. 중요한 정보에는 별도의 보안 검토가
                필요합니다.
              </p>
            </section>
          </div>
        </details>
      </section>
    </main>
  )
}

export default App
