import { assertEquals, assertThrows } from "@std/assert";
import { test } from "@cross/test";

import base64Default, {
  base64,
  decodeStream,
  encodeStream,
  fromArrayBuffer,
  fromBytes,
  toBytes,
} from "../src/base64.ts";
import * as activeExports from "../src/base64.ts";

// Load a second copy of the module with the native ES2026 methods hidden, to test the fallback
// deno-lint-ignore no-explicit-any
const U = Uint8Array as any, P = Uint8Array.prototype as any;
const nativeFrom = U.fromBase64, nativeTo = P.toBase64;
delete U.fromBase64;
delete P.toBase64;
const fallbackExports = await import("../src/base64.ts?fallback");
const fallback = fallbackExports.base64;
if (nativeFrom) U.fromBase64 = nativeFrom;
if (nativeTo) P.toBase64 = nativeTo;

const implementations = [["active", base64], ["fallback", fallback]] as const;

test("Default export is the base64 object (1.x compatibility)", function () {
  assertEquals(base64Default, base64);
  assertEquals(base64Default.fromString("Hello world"), "SGVsbG8gd29ybGQ=");
});

test("1.x style usage by @simplewebauthn/server keeps working", function () {
  const bytes = new TextEncoder().encode("WebAuthn ✓");
  const b64url = base64Default.fromArrayBuffer(bytes.buffer, true);
  assertEquals(new Uint8Array(base64Default.toArrayBuffer(b64url, true)), bytes);
  assertEquals(base64Default.validate(b64url, true), true);
  assertEquals(base64Default.toString(base64Default.fromString("åäö", true), true), "åäö");
});

for (const [name, b] of implementations) {
  test(`[${name}] encodes typed array views, respecting offset`, function () {
    const view = new Uint8Array([0, 1, 2, 3, 4, 5]).subarray(2, 4);
    assertEquals(b.fromBytes(view), "AgM=");
    assertEquals(b.fromArrayBuffer(view), "AgM=");
    assertEquals(b.fromBytes(new DataView(view.buffer, 2, 2)), "AgM=");
    assertEquals(b.fromBytes(new Uint16Array([0xffff])), "//8=");
    assertEquals(b.fromBytes(new Uint16Array([0xffff]), true), "__8");
  });

  test(`[${name}] toBytes returns an Uint8Array`, function () {
    const result = b.toBytes("AAECAwQFBgcI");
    assertEquals(result instanceof Uint8Array, true);
    assertEquals(result, Uint8Array.from([0, 1, 2, 3, 4, 5, 6, 7, 8]));
    assertEquals(b.toArrayBuffer("AgM=").byteLength, 2);
  });

  test(`[${name}] padding is optional and whitespace ignored when decoding`, function () {
    assertEquals(b.toString("SGVsbG8gd29ybGQ"), "Hello world");
    assertEquals(b.toString("SGVsbG8gd29ybGQ=", true), "Hello world");
    assertEquals(b.toString("SGVs\nbG8g\r\nd29y bGQ="), "Hello world");
  });

  test(`[${name}] rejects invalid input instead of returning garbage`, function () {
    for (const bad of ["@@@@", "ab-d", "c3ViamVjdHM_X2Q9MQ", "A", "AAAAA", "QQ=", "QQ===", "Q=Q=", "é"]) {
      assertThrows(() => b.toBytes(bad), SyntaxError, undefined, bad);
    }
    for (const bad of ["ab+d", "PDw/Pz8+Pg==", "A"]) {
      assertThrows(() => b.toBytes(bad, true), SyntaxError, undefined, bad);
    }
    // deno-lint-ignore no-explicit-any
    assertThrows(() => b.toBytes(undefined as any), TypeError);
    // deno-lint-ignore no-explicit-any
    assertThrows(() => b.fromString(null as any), TypeError);
  });

  test(`[${name}] validate is strict`, function () {
    assertEquals(b.validate("ab-d"), false);
    assertEquals(b.validate("ab+d", true), false);
    assertEquals(b.validate("A"), false);
    assertEquals(b.validate("==="), false);
    assertEquals(b.validate("QQ="), false);
    assertEquals(b.validate("QQ=="), true);
    assertEquals(b.validate("QQ"), true);
    assertEquals(b.validate("QQ", true), true);
    assertEquals(b.validate("QQ==", true), false);
    assertEquals(b.validate(""), true);
    // deno-lint-ignore no-explicit-any
    assertEquals(b.validate(42 as any), false);
  });
}

test("Fallback and active implementation agree", function () {
  const alphabet = "AQgz09+/-_= \n=";
  let seed = 1;
  const rand = (n: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
  const attempt = (b: typeof base64, s: string, url: boolean) => {
    try {
      return Array.from(b.toBytes(s, url)).join(",");
    } catch (e) {
      return (e as Error).name;
    }
  };
  for (let i = 0; i < 20000; i++) {
    const len = rand(10);
    let s = "";
    for (let j = 0; j < len; j++) s += alphabet[rand(alphabet.length)];
    const bytes = new Uint8Array(len).map(() => rand(256));
    for (const url of [false, true]) {
      assertEquals(attempt(fallback, s, url), attempt(base64, s, url), JSON.stringify(s));
      assertEquals(fallback.fromBytes(bytes, url), base64.fromBytes(bytes, url));
      if (base64.validate(s, url)) base64.toBytes(s, url);
    }
  }
});

test("Round trip of all byte values, named exports", function () {
  const bytes = new Uint8Array(256).map((_, i) => i);
  for (const url of [false, true]) {
    assertEquals(toBytes(fromBytes(bytes, url), url), bytes);
    assertEquals(new Uint8Array(base64.toArrayBuffer(fromArrayBuffer(bytes.buffer, url), url)), bytes);
  }
});

// Streams: split input at random points, the result must equal the one-shot functions
async function pipe<I, O>(stream: TransformStream<I, O>, chunks: I[]): Promise<O[]> {
  const out: O[] = [];
  const writing = (async () => {
    const writer = stream.writable.getWriter();
    for (const c of chunks) await writer.write(c);
    await writer.close();
  })();
  const reading = (async () => {
    for await (const c of stream.readable as unknown as AsyncIterable<O>) out.push(c);
  })();
  const [w, r] = await Promise.allSettled([writing, reading]);
  if (r.status === "rejected") throw r.reason;
  if (w.status === "rejected") throw w.reason;
  return out;
}
const split = <T extends { length: number; slice(a: number, b?: number): T }>(
  data: T,
  rand: (n: number) => number,
): T[] => {
  const parts: T[] = [];
  let i = 0;
  while (i < data.length) {
    const n = rand(6);
    parts.push(data.slice(i, i + n));
    i += n;
  }
  return parts;
};
const concat = (parts: Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) out.set(p, (o += p.length) - p.length);
  return out;
};

const streamImpls = [
  ["active", { ...activeExports, pipeThrough: pipe }],
  ["fallback", { ...fallbackExports, pipeThrough: pipe }],
] as const;
for (const [name, b] of streamImpls) {
  test(`[${name}] encodeStream matches fromBytes for any chunking`, async function () {
    let seed = 7;
    const rand = (n: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
    for (let i = 0; i < 500; i++) {
      const bytes = new Uint8Array(rand(40)).map(() => rand(256));
      for (const url of [false, true]) {
        const out = await b.pipeThrough(b.encodeStream(url), split(bytes, rand));
        assertEquals(out.join(""), b.base64.fromBytes(bytes, url));
      }
    }
  });

  test(`[${name}] decodeStream matches toBytes for any chunking`, async function () {
    let seed = 11;
    const rand = (n: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
    const alphabet = "AQgz09+/-_= \n=";
    const oneShot = (s: string, url: boolean) => {
      try {
        return Array.from(b.base64.toBytes(s, url)).join(",");
      } catch (e) {
        return (e as Error).name;
      }
    };
    for (let i = 0; i < 3000; i++) {
      let s = "";
      for (let j = rand(14); j > 0; j--) s += alphabet[rand(alphabet.length)];
      for (const url of [false, true]) {
        let streamed: string;
        try {
          streamed = Array.from(concat(await b.pipeThrough(b.decodeStream(url), split(s, rand))))
            .join(",");
        } catch (e) {
          streamed = (e as Error).name;
        }
        assertEquals(streamed, oneShot(s, url), JSON.stringify(s));
      }
    }
  });
}

test("encodeStream copies its carry, so producers may reuse buffers", async function () {
  const buf = new Uint8Array([1, 2, 3, 4]);
  const chunks = [buf.subarray(0, 2), new Uint8Array([3, 4])];
  const stream = encodeStream();
  const writer = stream.writable.getWriter();
  const reading = new Response(stream.readable.pipeThrough(new TextEncoderStream())).text();
  await writer.write(chunks[0]);
  buf.fill(0);
  await writer.write(chunks[1]);
  await writer.close();
  assertEquals(await reading, "AQIDBA==");
});
