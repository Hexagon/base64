<p align="center">
  <img src="https://cdn.jsdelivr.net/gh/hexagon/base64@main/docs/base64.png" alt="@hexagon/base64" width="200" height="200"><br>
  <br>Probably the only JavaScript base64 library you'll ever need!<br>
</p>

# @hexagon/base64

Encode, decode and validate base64/base64url to string/arraybuffer and vice-versa. Works in Node, Deno and browser.

[![CI](https://github.com/Hexagon/base64/actions/workflows/test.yml/badge.svg)](https://github.com/Hexagon/base64/actions/workflows/test.yml) 
[![npm version](https://badge.fury.io/js/@hexagon%2Fbase64.svg)](https://badge.fury.io/js/@hexagon%2Fbase64) [![NPM Downloads](https://img.shields.io/npm/dm/@hexagon/base64.svg)](https://www.npmjs.org/package/@hexagon/base64) [![jsdelivr](https://data.jsdelivr.com/v1/package/npm/@hexagon/base64/badge?style=rounded)](https://www.jsdelivr.com/package/npm/@hexagon/base64) 
[![MIT License](https://img.shields.io/badge/license-MIT-blue.svg)](https://github.com/Hexagon/base64/blob/master/LICENSE) 

*   Supports regular base64 and base64url
*   Convert to/from string, `Uint8Array`/`Buffer`/any typed array, or `ArrayBuffer`
*   Uses the native ES2026 `Uint8Array.fromBase64`/`toBase64` when available, with an identical
    pure JavaScript fallback everywhere else
*   Strict: invalid input throws a `SyntaxError` instead of decoding to garbage
*   Streaming encode/decode of large payloads with standard Web Streams
*   Validate / identify base64 and base64url
*   Works in Node.js >=18 (both require and import), Deno, Bun and browsers (UMD or ES-module).
*   Includes [TypeScript](https://www.typescriptlang.org/) typings. Zero dependencies, ~3 kB minified.

> **Upgrading from 1.x or 2.x?** 3.x is a drop-in replacement for both, `import base64 from` and
> `import { base64 } from` both work. See the [migration guide](https://base64.56k.guru/migration.html).


```javascript
// Encode string as regular base64
const example1enc = base64.fromString("Hellö Wörld, how are you doing today?!");
console.log(example1enc);
// > SGVsbMO2IFfDtnJsZCwgaG93IGFyZSB5b3UgZG9pbmcgdG9kYXk/IQ==

// Decode string as regular base64
const example1dec = base64.toString("SGVsbMO2IFfDtnJsZCwgaG93IGFyZSB5b3UgZG9pbmcgdG9kYXk/IQ==");
console.log(example1dec);
// > Hellö Wörld, how are you doing today?!
```

Full documentation available at [base64.56k.guru](https://base64.56k.guru)

## Quick Installation

**Node.js:**

```bash
npm install @hexagon/base64 --save
```

**Deno (jsr.io):**
```js
import { base64 } from "jsr:@hexagon/base64";
```

For browser/cdn usage, refer to the documentation.

### Quick API

 - __fromBytes(data, urlMode)__ - Encodes `Uint8Array` (or any typed array, `DataView`, `ArrayBuffer`) into base64, or unpadded base64url if urlMode(optional) is true
 - __toBytes(str, urlMode)__ - Decodes base64 string (or base64url string if urlMode is true) to `Uint8Array`

 - __fromArrayBuffer(buffer, urlMode)__ - Same as `fromBytes`
 - __toArrayBuffer(str, urlMode)__ - Decodes base64 string (or base64url string if urlMode is true) to `ArrayBuffer`

 - __fromString(str, urlMode)__ - Encodes `String` into base64 string(base64url string if urlMode is true)
 - __toString(str, urlMode)__ - Decodes base64 or base64url string to `String`

- __encodeStream(urlMode)__ - `TransformStream` from binary chunks to base64 string chunks, for large payloads
- __decodeStream(urlMode)__ - `TransformStream` from base64 string chunks to `Uint8Array` chunks

- __validate(str, urlMode)__ - Returns true if `String` str is valid base64/base64url depending on urlMode

All decoding functions accept optional padding, ignore whitespace, and throw `SyntaxError` on invalid input.

## Contributing

See [Contribution Guide](https://base64.56k.guru/contributing.html)

## Donations

If you found this library helpful and wish to support its development, consider making a donation through [Hexagon's GitHub Sponsors page](https://github.com/sponsors/hexagon). Your generosity ensures the library's continued development and maintenance.

### Contributors

The underlying code is loosely based on [github.com/niklasvh/base64-arraybuffer](https://github.com/niklasvh/base64-arraybuffer)

## License

MIT
