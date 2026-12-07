# 3.0 plan

## Why 1.x users did not move to 2.x

npm downloads, week before 2026-12-07:

| Version | Downloads/week | Share  |
| ------- | -------------- | ------ |
| 1.1.28  | 14,349,259     | 99.2 % |
| 2.0.4   | 112,064        | 0.8 %  |

1. **Almost all traffic is transitive, through one package.** `@simplewebauthn/server` (latest,
   14.1.0) depends on `@hexagon/base64@^1.1.27`. End users never pick the version; the semver range
   pins them to 1.x, and nobody gets 2.x unless that dependency is bumped.
2. **2.0 broke the import SimpleWebAuthn uses.** 1.x had a default export, and
   `@simplewebauthn/server` does `import base64 from "@hexagon/base64"` (ESM) and
   `__importDefault(require("@hexagon/base64"))` (CJS). 2.0 removed the default export, so bumping
   the range breaks their build, for zero functional gain.
3. **2.0 gave consumers nothing to gain.** Same API, same behavior; the changes (TypeScript source,
   esbuild, JSR) benefit the maintainer, not the user. No changelog or migration guide explained
   what changed.

## What 3.0 does about it

- **Drop-in for both 1.x and 2.x**: default export restored, named exports kept, CJS `require`
  and UMD global unchanged. Verified by running `@simplewebauthn/server@14` unmodified against the
  3.0 build (ESM and CJS).
- **A reason to upgrade, relevant to its main user (WebAuthn, i.e. untrusted base64url input)**:
  - Strict decoding. 1.x/2.x silently decoded invalid characters to zero bytes, accepted wrong
    alphabet and impossible lengths. 3.0 throws `SyntaxError`.
  - Fixed `validate`: standard base64 accepted `-`, any length and `===`.
  - `fromArrayBuffer` accepts `Uint8Array`/`Buffer` views and encodes only the viewed bytes. The
    old API pushed users to `.buffer`, which leaks the whole underlying buffer for subarrays (e.g.
    Node Buffers from the shared pool).
- **Today's landscape**: uses the native ES2026 `Uint8Array.fromBase64`/`toBase64` (Chrome 140+,
  Firefox 133+, Safari 18.2+, Node 25+, Deno, Bun) when present. The fallback is fuzz-tested to give
  identical output and errors, so behavior does not depend on runtime. The library becomes the
  "native semantics everywhere" polyfill plus base64url/string conveniences, rather than a
  competitor to the platform. New `toBytes`/`fromBytes` work in `Uint8Array`, the type the platform
  standardized on.

- **Large payloads**: `encodeStream`/`decodeStream` (Web `TransformStream`, available in every
  supported runtime), tested to give the same result as the one-shot functions for any chunking.
  The fallback encoder now writes to a byte buffer instead of concatenating strings, about 40x
  faster than 2.0.4 (64 MB: 12 s to 0.3 s on Node 22).

## Release steps

1. Publish `3.0.0-dev.x`, then `3.0.0` (npm + JSR).
2. Open a PR to SimpleWebAuthn bumping `@hexagon/base64` to `^3.0.0`. No code changes needed on
   their side; the selling point is strict decoding of untrusted credential data. This single PR
   moves ~99 % of downloads.
3. Publish a final `1.1.29`? Not needed: 3.x covers 1.x users directly.
4. Long term: once native base64 is baseline everywhere (Node 24 reaches EOL April 2028), 3.x
   reduces to a thin wrapper, which is fine: the value is the stable API and identical semantics.
