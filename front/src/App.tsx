import { useState } from 'react'
import './App.css'

function App() {
  const [mode, setMode] = useState<'encrypt' | 'decrypt'>('encrypt')
  const [text, setText] = useState('')
  const [password, setPassword] = useState('')
  const [result, setResult] = useState('')
  const [copyMessage, setCopyMessage] = useState('')

  const handleCopy = async () => {
    if (!result) {
      return
    }

    try {
      await navigator.clipboard.writeText(result)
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
          onSubmit={(event) => event.preventDefault()}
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
                  onChange={() => setMode('encrypt')}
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
                  onChange={() => setMode('decrypt')}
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
              onChange={(event) => setText(event.target.value)}
              placeholder={
                mode === 'encrypt'
                  ? '암호화할 텍스트를 입력하세요'
                  : '복호화할 암호문을 붙여넣으세요'
              }
              rows={7}
              spellCheck={false}
            />
          </div>

          <div className="field-group">
            <label htmlFor="password-input">비밀번호</label>
            <input
              id="password-input"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="비밀번호를 입력하세요"
              autoComplete="off"
            />
          </div>

          <button className="execute-button" type="submit">
            {mode === 'encrypt' ? '텍스트 암호화' : '암호문 복호화'}
          </button>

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
                  disabled={!result}
                >
                  복사
                </button>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={handleClear}
                  disabled={!text && !password && !result}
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
            />
            {copyMessage && (
              <p className="copy-message" role="status" aria-live="polite">
                {copyMessage}
              </p>
            )}
          </section>
        </form>
      </section>
    </main>
  )
}

export default App
