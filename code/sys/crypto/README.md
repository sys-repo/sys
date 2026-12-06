# @sys/crypto

Compute hashes, validate curve public keys, format digests, and sign or verify data with Ed25519.

Import the operation you need:

- [`/hash`](https://jsr.io/@sys/crypto/doc/hash): SHA-256, SHA-1, and composite hashes.
- [`/curves`](https://jsr.io/@sys/crypto/doc/curves): strict Ed25519 public-key validation;
  [contract and limits](./src/m.Curves/README.md).
- [`/sign/ed25519`](https://jsr.io/@sys/crypto/doc/sign/ed25519): `SignEd25519` key generation,
  signing, and verification; also exported from `/sign`.
- [`/fmt`](https://jsr.io/@sys/crypto/doc/fmt): console formatting for hash data.

The root exports package metadata, types, and `FileHashUri`. Import `Hash`, `Curves`, and the
signing libraries from their subpaths, not the root. `/t` is the type-only entry.

## Hash text or a byte range

```ts
import { Hash } from 'jsr:@sys/crypto/hash';

const digest = Hash.sha256('hello');
const short = Hash.shorten(digest, [8, 6]);
console.info(short);
```

`Hash.sha256` and `Hash.sha1` accept text or a `Uint8Array` view over a fixed, attached
`ArrayBuffer`. Text is encoded as UTF-8 without normalization; a view hashes only its selected
range. Choose the representation of structured values before calling Hash. Invalid input, including
raw buffers, shared or resizable backing, and detached views, throws `TypeError`.

Digests default to lowercase hex with the algorithm prefix. For standard padded Base64 of the raw
digest bytes, use `{ encoding: 'base64' }`. Shorten a digest only for display; keep the full digest
for comparisons and integrity checks.

`CompositeHash.builder()` records the digest and byte length of each part. Its aggregate folds the
part hash tokens in key order; names determine order, but names and sizes are not included in the
hash input. Compare named parts when paths and sizes must match.

A hash does not authenticate its source. Signature verification depends on a trusted public key.
