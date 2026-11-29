import {
  deriveAesKey,
  getSubtleCrypto,
  PBKDF2_ITERATIONS,
  SALT_LENGTH_BYTES,
} from './webCrypto'

const IV_LENGTH_BYTES = 12

export interface CiphertextEnvelopeV1 {
  format: 'crypt-page'
  version: 1
  algorithm: 'AES-GCM-256'
  kdf: {
    name: 'PBKDF2-HMAC-SHA-256'
    iterations: 600_000
  }
  salt: string
  iv: string
  ciphertext: string
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  const chunkSize = 0x8000

  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    const chunk = bytes.subarray(offset, offset + chunkSize)
    binary += String.fromCharCode(...chunk)
  }

  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

export async function encryptText(
  plaintext: string,
  password: string,
): Promise<string> {
  if (!plaintext) {
    throw new TypeError('암호화할 텍스트를 입력해 주세요.')
  }

  const subtle = getSubtleCrypto()
  const salt = globalThis.crypto.getRandomValues(
    new Uint8Array(SALT_LENGTH_BYTES),
  )
  const key = await deriveAesKey(password, salt)
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(IV_LENGTH_BYTES))
  const ciphertext = await subtle.encrypt(
    { name: 'AES-GCM', iv, tagLength: 128 },
    key,
    new TextEncoder().encode(plaintext),
  )

  const envelope: CiphertextEnvelopeV1 = {
    format: 'crypt-page',
    version: 1,
    algorithm: 'AES-GCM-256',
    kdf: {
      name: 'PBKDF2-HMAC-SHA-256',
      iterations: PBKDF2_ITERATIONS,
    },
    salt: toBase64Url(salt),
    iv: toBase64Url(iv),
    ciphertext: toBase64Url(new Uint8Array(ciphertext)),
  }

  return JSON.stringify(envelope)
}
