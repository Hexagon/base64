/**
 * @hexagon/base64 - base64 and base64url encoding, decoding and validation.
 *
 * Uses the native `Uint8Array.prototype.toBase64` / `Uint8Array.fromBase64` (ES2026) when the
 * runtime provides them, and an equivalent pure JavaScript implementation otherwise.
 *
 * @module
 */

/** Anything that can be encoded: an `ArrayBuffer`, a `SharedArrayBuffer` or any typed array/`DataView`. */
export type BinaryInput = ArrayBufferLike | ArrayBufferView;

// Regular base64 characters
const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

// Base64url characters
const charsUrl = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

// Lookup tables, 255 marks an invalid character
const genLookup = (alphabet: string): Uint8Array => {
  const table = new Uint8Array(256).fill(255);
  for (let i = 0; i < alphabet.length; i++) {
    table[alphabet.charCodeAt(i)] = i;
  }
  return table;
};
const lookup = genLookup(chars);
const lookupUrl = genLookup(charsUrl);

/**
 * Validation patterns. Base64 padding is optional but must be correct when present,
 * base64url must not be padded (RFC 4648 section 5 / RFC 7515).
 */
const base64Pattern = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}(?:==)?|[A-Za-z0-9+/]{3}=?)?$/;
const base64UrlPattern = /^(?:[A-Za-z0-9\-_]{4})*(?:[A-Za-z0-9\-_]{2,3})?$/;

// ASCII whitespace, ignored when decoding (same set as the native implementation)
const whitespace = /[\t\n\f\r ]/g;

/**
 * Native ES2026 base64 support (Chrome 140+, Firefox 133+, Safari 18.2+, Node 25+, Deno, Bun)
 */
interface NativeUint8ArrayConstructor {
  fromBase64(
    str: string,
    options?: { alphabet?: "base64" | "base64url"; lastChunkHandling?: "loose" },
  ): Uint8Array;
}
interface NativeUint8Array {
  toBase64(options?: { alphabet?: "base64" | "base64url"; omitPadding?: boolean }): string;
}
const hasNative = typeof (Uint8Array as unknown as Partial<NativeUint8ArrayConstructor>)
      .fromBase64 === "function" &&
  typeof (Uint8Array.prototype as unknown as Partial<NativeUint8Array>).toBase64 === "function";

/**
 * Get an Uint8Array view of the input, respecting byteOffset/byteLength of views. Never copies.
 */
function asBytes(data: BinaryInput): Uint8Array {
  if (data instanceof Uint8Array) return data;
  if (ArrayBuffer.isView(data)) {
    return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  }
  return new Uint8Array(data);
}

// Character codes of each alphabet, used by the fallback encoder
const codes = new Uint8Array(64).map((_, i) => chars.charCodeAt(i));
const codesUrl = new Uint8Array(64).map((_, i) => charsUrl.charCodeAt(i));

function encodeFallback(bytes: Uint8Array, urlMode: boolean): string {
  const target = urlMode ? codesUrl : codes;
  const len = bytes.length;
  const full = len - (len % 3);
  const remainder = len - full;
  // Write ASCII codes to a buffer and decode once, much faster than string concatenation
  const out = new Uint8Array(
    (full / 3) * 4 + (remainder ? (urlMode ? remainder + 1 : 4) : 0),
  );
  let p = 0;
  let i = 0;
  for (; i < full; i += 3) {
    const n = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
    out[p++] = target[n >> 18];
    out[p++] = target[(n >> 12) & 63];
    out[p++] = target[(n >> 6) & 63];
    out[p++] = target[n & 63];
  }
  if (remainder) {
    const n = (bytes[i] << 16) | (remainder === 2 ? bytes[i + 1] << 8 : 0);
    out[p++] = target[n >> 18];
    out[p++] = target[(n >> 12) & 63];
    if (remainder === 2) out[p++] = target[(n >> 6) & 63];
    if (!urlMode) { while (p < out.length) out[p++] = 61; // "="
     }
  }
  return new TextDecoder().decode(out);
}

function decodeFallback(input: string, urlMode: boolean): Uint8Array {
  let data = input.replace(whitespace, "");

  // Strip and verify optional padding
  const padStart = data.indexOf("=");
  if (padStart !== -1) {
    const padding = data.length - padStart;
    if (
      padding > 2 || (padding === 2 && data[padStart + 1] !== "=") ||
      data.length % 4 !== 0
    ) {
      throw new SyntaxError("Invalid base64 padding");
    }
    data = data.substring(0, padStart);
  }

  const len = data.length;
  if (len % 4 === 1) {
    throw new SyntaxError("Invalid base64 length");
  }

  const table = urlMode ? lookupUrl : lookup;
  const bytes = new Uint8Array((len * 3) >> 2);
  let p = 0;
  for (let i = 0; i < len; i += 4) {
    const remaining = len - i;
    const e1 = table[data.charCodeAt(i)];
    const e2 = table[data.charCodeAt(i + 1)];
    const e3 = remaining > 2 ? table[data.charCodeAt(i + 2)] : 0;
    const e4 = remaining > 3 ? table[data.charCodeAt(i + 3)] : 0;
    // Characters above 255 index out of range (undefined), which also fails this check
    if (!((e1 | e2 | e3 | e4) < 64)) {
      throw new SyntaxError(`Invalid ${urlMode ? "base64url" : "base64"} character`);
    }
    bytes[p++] = (e1 << 2) | (e2 >> 4);
    if (remaining > 2) bytes[p++] = ((e2 & 15) << 4) | (e3 >> 2);
    if (remaining > 3) bytes[p++] = ((e3 & 3) << 6) | e4;
  }
  return bytes;
}

function assertString(str: unknown): asserts str is string {
  if (typeof str !== "string") {
    throw new TypeError("Expected a string");
  }
}

/**
 * Encode binary data as base64 (or base64url, without padding, if `urlMode` is true).
 * @public
 *
 * @param {BinaryInput} data - Uint8Array, Node.js Buffer, any other typed array/DataView, or ArrayBuffer
 * @param {boolean} [urlMode] - If set to true, a base64url string without padding is returned
 * @returns {string} - Base64 representation of data
 */
function fromBytes(data: BinaryInput, urlMode?: boolean): string {
  const bytes = asBytes(data);
  if (hasNative) {
    return (bytes as unknown as NativeUint8Array).toBase64(
      urlMode ? { alphabet: "base64url", omitPadding: true } : undefined,
    );
  }
  return encodeFallback(bytes, !!urlMode);
}

/**
 * Decode a base64 (or base64url if `urlMode` is true) string to an Uint8Array.
 *
 * Padding is optional and ASCII whitespace is ignored.
 * @public
 *
 * @param {string} str - Base64 or base64url encoded data
 * @param {boolean} [urlMode] - If set to true, base64url is expected
 * @returns {Uint8Array} - Decoded data
 * @throws {SyntaxError} - If the input contains invalid characters, padding or length
 */
function toBytes(str: string, urlMode?: boolean): Uint8Array {
  assertString(str);
  if (hasNative) {
    return (Uint8Array as unknown as NativeUint8ArrayConstructor).fromBase64(str, {
      alphabet: urlMode ? "base64url" : "base64",
      lastChunkHandling: "loose",
    });
  }
  return decodeFallback(str, !!urlMode);
}

/**
 * Encode binary data as base64 (or base64url, without padding, if `urlMode` is true).
 *
 * Accepts any typed array or DataView too, only the viewed bytes are encoded.
 * @public
 *
 * @param {BinaryInput} arrBuf - ArrayBuffer, Uint8Array, Node.js Buffer or any other ArrayBufferView
 * @param {boolean} [urlMode] - If set to true, a base64url string without padding is returned
 * @returns {string} - Base64 representation of data
 */
function fromArrayBuffer(arrBuf: BinaryInput, urlMode?: boolean): string {
  return fromBytes(arrBuf, urlMode);
}

/**
 * Decode a base64 (or base64url if `urlMode` is true) string to an ArrayBuffer.
 * @public
 *
 * @param {string} data - Base64 or base64url encoded data
 * @param {boolean} [urlMode] - If set to true, base64url is expected
 * @returns {ArrayBuffer} - Decoded data
 * @throws {SyntaxError} - If the input contains invalid characters, padding or length
 */
function toArrayBuffer(data: string, urlMode?: boolean): ArrayBuffer {
  // Both implementations return a freshly allocated, exactly sized buffer
  return toBytes(data, urlMode).buffer as ArrayBuffer;
}

/**
 * Encode a string (as UTF-8) to base64 (or base64url, without padding, if `urlMode` is true).
 * @public
 *
 * @param {string} str - String to be encoded
 * @param {boolean} [urlMode] - If set to true, a base64url string without padding is returned
 * @returns {string} - Base64 encoded string
 */
function fromString(str: string, urlMode?: boolean): string {
  assertString(str);
  return fromBytes(new TextEncoder().encode(str), urlMode);
}

/**
 * Decode base64 (or base64url if `urlMode` is true) to a string, interpreting the data as UTF-8.
 * @public
 *
 * @param {string} str - Base64 or base64url encoded string
 * @param {boolean} [urlMode] - If set to true, base64url is expected
 * @returns {string} - Decoded string
 * @throws {SyntaxError} - If the input contains invalid characters, padding or length
 */
function toString(str: string, urlMode?: boolean): string {
  return new TextDecoder().decode(toBytes(str, urlMode));
}

/**
 * Check whether a string is valid base64 (or base64url if `urlMode` is true).
 *
 * Base64 padding is optional but must be correct when present. Base64url must be unpadded.
 * Whitespace is not allowed. A string that validates is always accepted by the decoders.
 * @public
 *
 * @param {string} encoded - Base64 or base64url encoded data
 * @param {boolean} [urlMode] - If set to true, base64url is expected
 * @returns {boolean} - Valid base64/base64url?
 */
function validate(encoded: string, urlMode?: boolean): boolean {
  if (!(typeof encoded === "string" || (encoded as unknown) instanceof String)) {
    return false;
  }
  return (urlMode ? base64UrlPattern : base64Pattern).test(encoded as string);
}

/**
 * Create a stream that encodes binary chunks to base64 (or unpadded base64url if `urlMode` is
 * true). The concatenated output equals `fromBytes` of the concatenated input, however the input
 * is split into chunks. Not part of the `base64` object, so bundlers can drop it when unused.
 * @public
 *
 * @example
 * const response = await fetch(url);
 * const encoded = response.body!.pipeThrough(encodeStream());
 *
 * @param {boolean} [urlMode] - If set to true, base64url without padding is produced
 * @returns {TransformStream<BinaryInput, string>} - Stream of base64 string chunks
 */
function encodeStream(urlMode?: boolean): TransformStream<BinaryInput, string> {
  let carry = new Uint8Array(0);
  return new TransformStream<BinaryInput, string>({
    transform(chunk, controller) {
      let bytes = asBytes(chunk);
      if (carry.length) {
        const merged = new Uint8Array(carry.length + bytes.length);
        merged.set(carry);
        merged.set(bytes, carry.length);
        bytes = merged;
      }
      const usable = bytes.length - (bytes.length % 3);
      if (usable) controller.enqueue(fromBytes(bytes.subarray(0, usable), urlMode));
      // Copy the remainder, the producer may reuse the chunk's buffer
      carry = bytes.slice(usable);
    },
    flush(controller) {
      if (carry.length) controller.enqueue(fromBytes(carry, urlMode));
    },
  });
}

/**
 * Create a stream that decodes base64 (or base64url if `urlMode` is true) string chunks to bytes.
 * Accepts and rejects exactly the same input as `toBytes`, however the input is split into
 * chunks; on invalid input the stream errors with a `SyntaxError`.
 * Not part of the `base64` object, so bundlers can drop it when unused.
 * @public
 *
 * @example
 * const bytes = textStream.pipeThrough(decodeStream(true));
 *
 * @param {boolean} [urlMode] - If set to true, base64url is expected
 * @returns {TransformStream<string, Uint8Array>} - Stream of decoded chunks
 */
function decodeStream(urlMode?: boolean): TransformStream<string, Uint8Array> {
  let carry = "";
  return new TransformStream<string, Uint8Array>({
    transform(chunk, controller) {
      assertString(chunk);
      const data = carry + chunk.replace(whitespace, "");
      const padStart = data.indexOf("=");
      let usable = padStart === -1 ? data.length : padStart;
      usable -= usable % 4;
      if (usable) controller.enqueue(toBytes(data.substring(0, usable), urlMode));
      carry = data.substring(usable);
      // Once padding is seen, only the final (at most 4 character) quantum may remain
      if (padStart !== -1 && carry.length > 4) {
        throw new SyntaxError("Invalid base64 padding");
      }
    },
    flush(controller) {
      if (carry) controller.enqueue(toBytes(carry, urlMode));
    },
  });
}

/**
 * @namespace base64
 */
const base64 = {
  toString,
  fromString,
  toArrayBuffer,
  fromArrayBuffer,
  toBytes,
  fromBytes,
  validate,
};

export {
  base64,
  decodeStream,
  encodeStream,
  fromArrayBuffer,
  fromBytes,
  fromString,
  toArrayBuffer,
  toBytes,
  toString,
  validate,
};

// Default export, for drop-in compatibility with 1.x (`import base64 from "@hexagon/base64"`)
export default base64;
