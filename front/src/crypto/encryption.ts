import {
  deriveAesKey,
  getSubtleCrypto,
  PBKDF2_ITERATIONS,
  SALT_LENGTH_BYTES,
} from './webCrypto.ts'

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

export class InvalidCiphertextFormatError extends Error {
  constructor() {
    super('암호문 형식이 올바르지 않습니다.')
    this.name = 'InvalidCiphertextFormatError'
  }
}

export class UnsupportedCiphertextFormatError extends Error {
  constructor() {
    super('지원하지 않는 암호문 형식입니다.')
    this.name = 'UnsupportedCiphertextFormatError'
  }
}

export class DecryptionFailedError extends Error {
  constructor() {
    super('암호문이 손상되었거나 비밀번호가 올바르지 않습니다.')
    this.name = 'DecryptionFailedError'
  }
}

export class InvalidDecryptedTextError extends Error {
  constructor() {
    super('복호화된 데이터가 UTF-8 텍스트 형식이 아닙니다.')
    this.name = 'InvalidDecryptedTextError'
  }
}

interface ParsedCiphertextEnvelope {
  salt: Uint8Array
  iv: Uint8Array
  ciphertext: Uint8Array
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

function fromBase64Url(value: string): Uint8Array {
  if (!/^[A-Za-z0-9_-]+$/.test(value) || value.length % 4 === 1) {
    throw new InvalidCiphertextFormatError()
  }

  const base64 = value.replace(/-/g, '+').replace(/_/g, '/')
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4)
  let binary: string

  try {
    binary = atob(padded)
  } catch (error) {
    if (error instanceof DOMException) {
      throw new InvalidCiphertextFormatError()
    }

    throw error
  }

  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index)
  }

  if (toBase64Url(bytes) !== value) {
    throw new InvalidCiphertextFormatError()
  }

  return bytes
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function hasExactKeys(
  value: Record<string, unknown>,
  expectedKeys: readonly string[],
): boolean {
  const keys = Object.keys(value)
  return (
    keys.length === expectedKeys.length &&
    expectedKeys.every((key) => Object.hasOwn(value, key))
  )
}

function assertCiphertextEnvelope(
  value: unknown,
): asserts value is CiphertextEnvelopeV1 {
  if (
    !isRecord(value) ||
    !hasExactKeys(value, [
      'format',
      'version',
      'algorithm',
      'kdf',
      'salt',
      'iv',
      'ciphertext',
    ])
  ) {
    throw new InvalidCiphertextFormatError()
  }

  if (
    typeof value.format !== 'string' ||
    typeof value.version !== 'number' ||
    typeof value.algorithm !== 'string'
  ) {
    throw new InvalidCiphertextFormatError()
  }

  if (
    value.format !== 'crypt-page' ||
    value.version !== 1 ||
    value.algorithm !== 'AES-GCM-256'
  ) {
    throw new UnsupportedCiphertextFormatError()
  }

  if (
    !isRecord(value.kdf) ||
    !hasExactKeys(value.kdf, ['name', 'iterations']) ||
    typeof value.kdf.name !== 'string' ||
    typeof value.kdf.iterations !== 'number' ||
    !Number.isInteger(value.kdf.iterations) ||
    typeof value.salt !== 'string' ||
    typeof value.iv !== 'string' ||
    typeof value.ciphertext !== 'string'
  ) {
    throw new InvalidCiphertextFormatError()
  }

  if (
    value.kdf.name !== 'PBKDF2-HMAC-SHA-256' ||
    value.kdf.iterations !== PBKDF2_ITERATIONS
  ) {
    throw new UnsupportedCiphertextFormatError()
  }
}

function parseCiphertextEnvelope(serialized: string): ParsedCiphertextEnvelope {
  let parsed: unknown

  try {
    parsed = JSON.parse(serialized)
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new InvalidCiphertextFormatError()
    }

    throw error
  }

  assertCiphertextEnvelope(parsed)

  const salt = fromBase64Url(parsed.salt)
  const iv = fromBase64Url(parsed.iv)
  const ciphertext = fromBase64Url(parsed.ciphertext)

  if (
    salt.byteLength !== SALT_LENGTH_BYTES ||
    iv.byteLength !== IV_LENGTH_BYTES ||
    ciphertext.byteLength < 16
  ) {
    throw new InvalidCiphertextFormatError()
  }

  return { salt, iv, ciphertext }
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

export async function decryptText(
  serialized: string,
  password: string,
): Promise<string> {
  if (!password) {
    throw new TypeError('비밀번호를 입력해 주세요.')
  }

  const { salt, iv, ciphertext } = parseCiphertextEnvelope(serialized)
  const key = await deriveAesKey(password, salt)
  const subtle = getSubtleCrypto()
  let plaintext: ArrayBuffer

  try {
    plaintext = await subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: new Uint8Array(iv),
        tagLength: 128,
      },
      key,
      new Uint8Array(ciphertext),
    )
  } catch (error) {
    if (error instanceof DOMException && error.name === 'OperationError') {
      throw new DecryptionFailedError()
    }

    throw error
  }

  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(plaintext)
  } catch (error) {
    if (error instanceof TypeError) {
      throw new InvalidDecryptedTextError()
    }

    throw error
  }
}
