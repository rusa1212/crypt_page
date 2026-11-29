import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  decryptText,
  DecryptionFailedError,
  encryptText,
  InvalidCiphertextFormatError,
  UnsupportedCiphertextFormatError,
  type CiphertextEnvelopeV1,
} from '../src/crypto/encryption.ts'

const password = 'correct horse battery staple'

function parseEnvelope(serialized: string): CiphertextEnvelopeV1 {
  return JSON.parse(serialized) as CiphertextEnvelopeV1
}

async function getDecryptionError(
  serialized: string,
  passphrase: string,
): Promise<Error> {
  try {
    await decryptText(serialized, passphrase)
  } catch (error) {
    if (error instanceof Error) {
      return error
    }

    throw error
  }

  throw new Error('Expected decryption to fail')
}

test('encrypts and decrypts Unicode text', async () => {
  const plaintext = '안녕하세요, crypt 🔐'
  const ciphertext = await encryptText(plaintext, password)

  assert.equal(await decryptText(ciphertext, password), plaintext)
})

test('uses a fresh salt and IV for each encryption', async () => {
  const first = parseEnvelope(await encryptText('same text', password))
  const second = parseEnvelope(await encryptText('same text', password))

  assert.notEqual(first.salt, second.salt)
  assert.notEqual(first.iv, second.iv)
})

test('does not return plaintext for a wrong password or modified ciphertext', async () => {
  const serialized = await encryptText('private text', password)
  const tampered = parseEnvelope(serialized)
  tampered.ciphertext = `${tampered.ciphertext.startsWith('A') ? 'B' : 'A'}${tampered.ciphertext.slice(1)}`

  const wrongPasswordError = await getDecryptionError(
    serialized,
    'incorrect password',
  )
  const modifiedCiphertextError = await getDecryptionError(
    JSON.stringify(tampered),
    password,
  )

  assert.ok(wrongPasswordError instanceof DecryptionFailedError)
  assert.ok(modifiedCiphertextError instanceof DecryptionFailedError)
  assert.equal(wrongPasswordError.message, modifiedCiphertextError.message)
})

test('rejects malformed, unsupported, and boundary inputs', async () => {
  const serialized = await encryptText('test text', password)
  const missingSalt = parseEnvelope(serialized)
  missingSalt.salt = 'AA'

  const extraField = {
    ...parseEnvelope(serialized),
    extra: 'unexpected',
  }
  const unsupportedVersion = {
    ...parseEnvelope(serialized),
    version: 2,
  }
  const malformedBase64 = {
    ...parseEnvelope(serialized),
    iv: 'not*base64url',
  }

  await assert.rejects(
    decryptText('{', password),
    InvalidCiphertextFormatError,
  )
  await assert.rejects(
    decryptText(JSON.stringify(missingSalt), password),
    InvalidCiphertextFormatError,
  )
  await assert.rejects(
    decryptText(JSON.stringify(extraField), password),
    InvalidCiphertextFormatError,
  )
  await assert.rejects(
    decryptText(JSON.stringify(malformedBase64), password),
    InvalidCiphertextFormatError,
  )
  await assert.rejects(
    decryptText(JSON.stringify(unsupportedVersion), password),
    UnsupportedCiphertextFormatError,
  )
  await assert.rejects(encryptText('', password), TypeError)
  await assert.rejects(encryptText('text', ''), TypeError)
  await assert.rejects(decryptText(serialized, ''), TypeError)
})
