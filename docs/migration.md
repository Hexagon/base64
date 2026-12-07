---
layout: page
title: "Migrating to 3.x"
nav_order: 4
---

# Migrating to 3.x

---

3.x is a drop-in replacement for both 1.x and 2.x for all valid input. Bump the version range and you
are done:

```bash
npm install @hexagon/base64@^3
```

## Imports

Every import style used by earlier versions works:

```javascript
import base64 from "@hexagon/base64"; // 1.x style (default export)
import { base64 } from "@hexagon/base64"; // 2.x style
import { fromString, toBytes } from "@hexagon/base64"; // individual functions
const base64 = require("@hexagon/base64"); // CommonJS, also via TypeScript's esModuleInterop
```

## Behavior changes

These only affect input that was already invalid, or that earlier versions handled incorrectly.

| Case                                                             | 1.x / 2.x                                     | 3.x                                      |
| ---------------------------------------------------------------- | --------------------------------------------- | ---------------------------------------- |
| Decoding invalid characters, e.g. `toArrayBuffer("@@@@")`        | Silently returned zeros                       | Throws `SyntaxError`                     |
| Decoding base64url with `urlMode` off (or vice versa)            | Silently returned incorrect bytes             | Throws `SyntaxError`                     |
| Decoding a string with impossible length, e.g. `"A"`, `"AAAAA"`  | Returned incorrect bytes                      | Throws `SyntaxError`                     |
| Decoding with whitespace / line breaks (PEM, MIME)               | Returned incorrect bytes                      | Whitespace is ignored                    |
| Decoding padded base64url                                        | Worked                                        | Works                                    |
| Passing a `Uint8Array`/`Buffer` to `fromArrayBuffer`             | Worked, but subarrays had to be passed as `.buffer`, which encoded the whole underlying buffer | Encodes exactly the viewed bytes |
| Passing a non-string to `toString`/`toArrayBuffer`/`fromString`   | Undefined behavior                            | Throws `TypeError`                       |
| `validate("ab-d")` (standard alphabet with `-`)                  | `true`                                        | `false`                                  |
| `validate("A")`, `validate("===")`, `validate("QQ=")`            | `true`                                        | `false`                                  |
| Node.js support                                                  | >= 4                                          | >= 18                                    |

If you decode untrusted input, wrap the call in `try`/`catch` or check it with `validate` first. A
string that passes `validate` is always accepted by the decoders.

## New in 3.x

- `toBytes(str, urlMode)` returns a `Uint8Array`, and `fromBytes(data, urlMode)` accepts any typed
  array, `DataView` or `ArrayBuffer`. These are the recommended functions for new code.
- `encodeStream(urlMode)` / `decodeStream(urlMode)` return Web `TransformStream`s for encoding and
  decoding large payloads chunk by chunk.
- The pure JavaScript encoder (used where native support is missing, e.g. Node.js < 25) is about 40
  times faster than in 2.x for large inputs.
- The native ES2026 `Uint8Array.fromBase64` / `Uint8Array.prototype.toBase64` are used when the
  runtime has them (Chrome 140+, Firefox 133+, Safari 18.2+, Node.js 25+, Deno, Bun). Older runtimes
  use a pure JavaScript fallback that is tested to produce identical output and errors.
