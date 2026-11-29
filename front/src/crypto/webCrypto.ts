export const PBKDF2_ITERATIONS = 600_000
export const SALT_LENGTH_BYTES = 16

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

export async function deriveAesKey(
  password: string,
  salt: Uint8Array,
): Promise<CryptoKey> {
  if (!password) {
    throw new TypeError('비밀번호를 입력해 주세요.')
  }

  if (salt.byteLength !== SALT_LENGTH_BYTES) {
    throw new TypeError('salt는 16바이트여야 합니다.')
  }

  const saltBytes = new Uint8Array(SALT_LENGTH_BYTES)
  saltBytes.set(salt)

  const subtle = getSubtleCrypto()
  const passwordKey = await subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveKey'],
  )

  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    passwordKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}
