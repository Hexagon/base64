---
layout: page
title: "Usage"
nav_order: 1
---

<p align="center">
  <img src="https://cdn.jsdelivr.net/gh/hexagon/base64@main/docs/base64.png" alt="@hexagon/base64" width="200" height="200"><br>
  <br>Probably the only JavaScript base64 library you'll ever need!<br>
</p>

This library is your go-to solution for encoding, decoding, and validating base64 and base64url for strings and array buffers. Written as a ES-module with full typings, it operates in any environment - like Node, Deno, Bun and browsers.

- Supports regular base64 and base64url
- Convert to/from string, `Uint8Array`/`Buffer`/any typed array, or `ArrayBuffer`
- Uses the native ES2026 `Uint8Array.fromBase64`/`toBase64` when available, with an identical pure JavaScript fallback
- Strict: invalid input throws a `SyntaxError` instead of decoding to garbage
- Streaming encode/decode of large payloads with standard Web Streams
- Validate / identify base64 and base64url
- Works in Node.js >=18 (both require and import), Deno, Bun and browsers (UMD or ES-module).
- Includes [TypeScript](https://www.typescriptlang.org/) typings.

# Usage

## fromBytes(data, urlMode)

This method encodes binary data into a base64 string. By default, it encodes to regular base64, but if the optional `urlMode` parameter is set to `true`, it will encode to unpadded base64url instead.

```javascript
	const bytes = new Uint8Array([1, 2, 3]);
	const encoded = base64.fromBytes(bytes); // "AQID"
```

### Parameters

- **data** (`Uint8Array`, Node.js `Buffer`, any other typed array, `DataView` or `ArrayBuffer`): The data to encode. For views, only the viewed bytes are encoded.
- **urlMode** (`Boolean`, Optional): When set to true, encoding is done to base64url. Default is `false`.

## toBytes(str, urlMode)

This method decodes a base64 or base64url string to a `Uint8Array`. Throws a `SyntaxError` on invalid input.

```javascript
	const bytes = base64.toBytes("AQID"); // Uint8Array [1, 2, 3]
```

### Parameters

- **str** (`String`): The base64 or base64url encoded string that needs to be decoded.
- **urlMode** (`Boolean`, Optional): When set to true, it expects a base64url string. Default is `false`.

## fromArrayBuffer(buffer, urlMode)

Same as `fromBytes`. Accepts an `ArrayBuffer` as well as any typed array or `DataView`.

```javascript
	const buffer = new ArrayBuffer(8); 
	const encoded = base64.fromArrayBuffer(buffer);
```

### Parameters

- **buffer** (`ArrayBuffer`, or any typed array/`DataView`): The data that needs to be encoded.
- **urlMode** (`Boolean`, Optional): When set to true, encoding is done to base64url. Default is `false`.

## toArrayBuffer(str, urlMode)

This method decodes a base64 or base64url string to an `ArrayBuffer`

```javascript
	const encodedStr = "SGVsbMO2IFfDtnJsZCwgaG93IGFyZSB5b3UgZG9pbmcgdG9kYXk/IQ==";
	const buffer = base64.toArrayBuffer(encodedStr);
```

### Parameters

- **str** (`String`): The base64 or base64url encoded string that needs to be decoded.
- **urlMode** (`Boolean`, Optional): When set to true, it expects a base64url string. Default is `false`.

## fromString(str, urlMode)

This method encodes a regular string to base64 or base64url string.

```javascript
	const encoded = base64.fromString("Hello World"); // "SGVsbG8gV29ybGQ="
```

### Parameters

- **str** (`String`): The string to be encoded (as UTF-8).
- **urlMode** (`Boolean`, Optional): When set to true, encoding is done to base64url. Default is `false`.

## toString(str, urlMode)

This method decodes a base64 or base64url string to a regular string.

```javascript
	const encodedStr = "SGVsbG8gV29ybGQ=";
	const decodedStr = base64.toString(encodedStr);
```

### Parameters

- **str** (`String`): The base64 or base64url encoded string that needs to be decoded.
- **urlMode** (`Boolean`, Optional): When set to true, it expects a base64url string. Default is `false`.

## encodeStream(urlMode) / decodeStream(urlMode)

For large payloads, these return standard Web `TransformStream`s, so data is processed chunk by
chunk instead of being held in memory as a whole. They work in Node.js >= 18, Deno, Bun and browsers.

- `encodeStream` takes binary chunks (`Uint8Array`, `Buffer`, any typed array or `ArrayBuffer`) and
  produces base64 string chunks.
- `decodeStream` takes string chunks and produces `Uint8Array` chunks.

The output is identical to `fromBytes`/`toBytes` on the whole input, regardless of how the input is
split into chunks. Invalid input errors the stream with a `SyntaxError`.

```javascript
import { decodeStream, encodeStream } from "@hexagon/base64";

// Encode a download to base64 without buffering it
const response = await fetch("https://example.com/large-file.bin");
const base64Text = response.body.pipeThrough(encodeStream());

// Decode a base64 text stream back to bytes
const bytes = base64Text.pipeThrough(decodeStream());
```

These are named exports only, not members of the `base64` object, so bundlers can drop them when
unused.

### Parameters

- **urlMode** (`Boolean`, Optional): When set to true, base64url is produced/expected. Default is `false`.

## validate(str, urlMode)

This method validates a string to check if it's a valid base64 or base64url string. Base64 padding is optional but must be correct when present, base64url must be unpadded, and whitespace is not allowed. A string that passes `validate` is always accepted by the decoding functions.

```js
	const inputStr = "SGVsbG8gV29ybGQ=";
	const isValid = base64.validate(inputStr);
```

### Parameters

- **str** (`String`): The string that needs to be validated.
- **urlMode** (`Boolean`, Optional): When set to true, it validates the string for base64url format. Default is false.

{% include multiplex.html %}

## Error Handling

- `toBytes`, `toArrayBuffer` and `toString` throw a `SyntaxError` if the input contains characters outside the selected alphabet, has misplaced or incorrect padding, or has an impossible length. Missing padding and ASCII whitespace (spaces, tabs, line breaks) are accepted.
- All functions taking a string throw a `TypeError` if passed something else.
- `validate` never throws, it returns `false` for anything that is not a string.

```javascript
try {
    const bytes = base64.toBytes(untrustedInput, true);
} catch (error) {
    // error.name === "SyntaxError"
}
```

Versions before 3.0 did not throw on invalid input, but silently decoded it to incorrect data.
