import { createHmac } from 'node:crypto';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

/**
 * Decodes a Base32-encoded secret string into a Buffer.
 * @param {string} base32Secret
 * @returns {Buffer}
 */
function decodeBase32(base32Secret) {
  const cleaned = base32Secret.toUpperCase().replace(/=+$/, '').replace(/\s+/g, '');
  let bits = '';

  for (const char of cleaned) {
    const val = BASE32_ALPHABET.indexOf(char);
    if (val === -1) {
      throw new Error(`Invalid Base32 character: ${char}`);
    }
    bits += val.toString(2).padStart(5, '0');
  }

  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    bytes.push(parseInt(bits.slice(i, i + 8), 2));
  }

  return Buffer.from(bytes);
}

/**
 * Generates an RFC 6238 Time-Based One-Time Password (TOTP).
 * @param {string} secret - Base32-encoded shared secret
 * @param {object} [options]
 * @param {number} [options.timestampMs] - Epoch timestamp in milliseconds (defaults to Date.now())
 * @param {number} [options.stepSeconds=30] - Time step window in seconds
 * @param {number} [options.digits=6] - Number of digits in the output OTP
 * @returns {string} Zero-padded OTP string
 */
export function generateTOTP(secret, options = {}) {
  const {
    timestampMs = Date.now(),
    stepSeconds = 30,
    digits = 6,
  } = options;

  const key = decodeBase32(secret);
  const counter = Math.floor(timestampMs / 1000 / stepSeconds);

  const counterBuffer = Buffer.alloc(8);
  counterBuffer.writeBigUInt64BE(BigInt(counter));

  const hmac = createHmac('sha1', key).update(counterBuffer).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;

  const binaryCode =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  const otp = binaryCode % 10 ** digits;
  return otp.toString().padStart(digits, '0');
}
