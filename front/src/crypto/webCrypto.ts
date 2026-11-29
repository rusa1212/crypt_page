export class WebCryptoUnavailableError extends Error {
  constructor() {
    super(
      '현재 환경에서 Web Crypto API를 사용할 수 없습니다. 최신 브라우저의 HTTPS 또는 localhost 환경에서 다시 시도해 주세요.',
    )
    this.name = 'WebCryptoUnavailableError'
  }
}

export function getSubtleCrypto(): SubtleCrypto {
  const subtle = globalThis.crypto?.subtle

  if (!subtle) {
    throw new WebCryptoUnavailableError()
  }

  return subtle
}
