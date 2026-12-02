// SPDX-FileCopyrightText: 2026 Qohesion contributors
// SPDX-License-Identifier: AGPL-3.0-or-later

/**
 * The constructions of ADR 0005 (ledger, receipt, checkpoint) and ADR 0007 (sealed ballots), written again from their
 * descriptions with `node:crypto` only. The verifier does not import the server's code: that is what makes it an
 * independent check. The tests compare it with the ledger package and the seal code of the web application.
 */

import { createDecipheriv, createHash, createPrivateKey, createPublicKey, diffieHellman, hkdfSync } from "node:crypto";

export const sha256 = (data: Uint8Array): Buffer => createHash("sha256").update(data).digest();

export const toHex = (bytes: Uint8Array): string => Buffer.from(bytes).toString("hex");

export function isHash(hex: unknown): hex is string {
  return typeof hex === "string" && /^[0-9a-f]{64}$/.test(hex);
}

// ---- Merkle tree, RFC 9162 section 2, SHA-256 ----

const LEAF = Buffer.from([0x00]);
const NODE = Buffer.from([0x01]);

export const leafHash = (entry: Uint8Array): Buffer => sha256(Buffer.concat([LEAF, entry]));
const nodeHash = (left: Uint8Array, right: Uint8Array): Buffer => sha256(Buffer.concat([NODE, left, right]));

/** Largest power of two strictly smaller than n (n >= 2). */
function split(n: number): number {
  let k = 1;
  while (k * 2 < n) k *= 2;
  return k;
}

/** Root over leaf hashes[start, start + size). */
function rangeRoot(leaves: readonly Buffer[], start: number, size: number): Buffer {
  if (size === 0) return sha256(new Uint8Array(0));
  if (size === 1) {
    const leaf = leaves[start];
    if (!leaf) throw new Error("Leaf out of range");
    return leaf;
  }
  const k = split(size);
  return nodeHash(rangeRoot(leaves, start, k), rangeRoot(leaves, start + k, size - k));
}

export const merkleRoot = (leaves: readonly Buffer[]): Buffer => rangeRoot(leaves, 0, leaves.length);

/** Audit path of the leaf at `index` (RFC 9162, section 2.1.3.1). */
export function inclusionPath(leaves: readonly Buffer[], index: number): Buffer[] {
  const walk = (idx: number, start: number, size: number): Buffer[] => {
    if (size === 1) return [];
    const k = split(size);
    return idx < k
      ? [...walk(idx, start, k), rangeRoot(leaves, start + k, size - k)]
      : [...walk(idx - k, start + k, size - k), rangeRoot(leaves, start, k)];
  };
  if (!Number.isInteger(index) || index < 0 || index >= leaves.length) throw new RangeError("No entry at this position");
  return walk(index, 0, leaves.length);
}

/** Checks an audit path against a root (RFC 9162, section 2.1.3.2). */
export function verifyInclusion(leaf: Buffer, index: number, size: number, path: readonly Buffer[], root: Buffer): boolean {
  if (!Number.isSafeInteger(index) || !Number.isSafeInteger(size) || index < 0 || index >= size) return false;
  let fn = index;
  let sn = size - 1;
  let r = leaf;
  for (const p of path) {
    if (sn === 0) return false;
    if (fn % 2 === 1 || fn === sn) {
      r = nodeHash(p, r);
      if (fn % 2 === 0) {
        while (fn % 2 === 0 && fn !== 0) {
          fn = Math.floor(fn / 2);
          sn = Math.floor(sn / 2);
        }
      }
    } else {
      r = nodeHash(r, p);
    }
    fn = Math.floor(fn / 2);
    sn = Math.floor(sn / 2);
  }
  return sn === 0 && r.equals(root);
}

// ---- Receipt code and checkpoint, ADR 0005 sections 4 and 5 ----

const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/** First 60 bits of the leaf hash in Crockford base32, as XXXX-XXXX-XXXX. */
export function receiptCode(leaf: Uint8Array): string {
  let value = 0n;
  for (let i = 0; i < 8; i++) value = (value << 8n) | BigInt(leaf[i] ?? 0);
  value >>= 4n;
  let text = "";
  for (let i = 11; i >= 0; i--) text += CROCKFORD[Number((value >> BigInt(i * 5)) & 31n)];
  return `${text.slice(0, 4)}-${text.slice(4, 8)}-${text.slice(8, 12)}`;
}

/** What a voter typed, as a canonical code, or null: case, spaces, hyphens and look-alike letters do not matter. */
export function normalizeReceiptCode(input: string): string | null {
  const cleaned = input.toUpperCase().replace(/[\s-]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1");
  if (!/^[0-9A-HJKMNP-TV-Z]{12}$/.test(cleaned)) return null;
  return `${cleaned.slice(0, 4)}-${cleaned.slice(4, 8)}-${cleaned.slice(8, 12)}`;
}

/** The checkpoint text and its digest (the value that is timestamped or signed), or null when a field is unusable. */
export function checkpoint(origin: string, size: number, root: string): { text: string; digest: string } | null {
  if (!/^[A-Za-z0-9._:-]{1,128}$/.test(origin) || !Number.isSafeInteger(size) || size < 0 || !isHash(root)) return null;
  const text = `qohesion-checkpoint-v1\n${origin}\n${size}\n${root}\n`;
  return { text, digest: toHex(sha256(Buffer.from(text, "utf8"))) };
}

// ---- Sealed ballots, ADR 0007 section 3 ----

const PKCS8_PREFIX = Buffer.from("302e020100300506032b656e04220420", "hex");
const SPKI_PREFIX = Buffer.from("302a300506032b656e032100", "hex");
const INFO = Buffer.from("qohesion-ballot-v1");
const PAD_TO = 256;

function fromBase32(text: string, bytes: number): Buffer | null {
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const char of text) {
    const index = CROCKFORD.indexOf(char);
    if (index === -1) return null;
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      out.push((value >> bits) & 255);
      value &= (1 << bits) - 1;
    }
  }
  return out.length >= bytes ? Buffer.from(out.slice(0, bytes)) : null;
}

/** A counting key as the application writes it ("QC-XXXX-..."), read into a private key, or null. */
export function privateKeyFromCountingKey(countingKey: string) {
  const normalized = countingKey.toUpperCase().replace(/O/g, "0").replace(/[IL]/g, "1").replace(/[^0-9A-Z]/g, "").replace(/^QC/, "");
  const raw = fromBase32(normalized, 32);
  if (!raw) return null;
  try {
    return createPrivateKey({ key: Buffer.concat([PKCS8_PREFIX, raw]), format: "der", type: "pkcs8" });
  } catch {
    return null;
  }
}

/**
 * Opens one sealed ballot: base64url of ephemeral public key (32), nonce (12), tag (16), ciphertext. The key is
 * X25519 agreement with the ephemeral key, HKDF-SHA-256 (salt: the ephemeral public key, info "qohesion-ballot-v1"),
 * AES-256-GCM. The plaintext is padded to the block of the poll: 256 bytes (a zero byte, a length byte, the text, zeros), or
 * for a poll whose largest answer is longer than 254 bytes a multiple of 256 (the byte 1, two length bytes, the text, zeros).
 * Returns null when the key is wrong or the ballot was altered (the tag does not match).
 */
export function openSealed(privateKey: NonNullable<ReturnType<typeof privateKeyFromCountingKey>>, sealed: string): string | null {
  try {
    const data = Buffer.from(sealed, "base64url");
    if (data.length < 32 + 12 + 16 + 1) return null;
    const ephemeralPublic = data.subarray(0, 32);
    const sender = createPublicKey({ key: Buffer.concat([SPKI_PREFIX, ephemeralPublic]), format: "der", type: "spki" });
    const shared = diffieHellman({ privateKey, publicKey: sender });
    const key = Buffer.from(hkdfSync("sha256", shared, ephemeralPublic, INFO, 32));
    const decipher = createDecipheriv("aes-256-gcm", key, data.subarray(32, 44));
    decipher.setAuthTag(data.subarray(44, 60));
    const plain = Buffer.concat([decipher.update(data.subarray(60)), decipher.final()]);
    if (plain[0] === 1) {
      // A poll whose largest answer does not fit 256 bytes: the byte 1, two length bytes (big endian), the text, zeros, in a multiple of 256 bytes.
      if (plain.length <= PAD_TO || plain.length % PAD_TO !== 0) return null;
      const size = plain.readUInt16BE(1);
      return size > plain.length - 3 ? null : plain.subarray(3, 3 + size).toString("utf8");
    }
    if (plain[0] !== 0) return plain.toString("utf8"); // an earlier, unpadded ballot
    if (plain.length !== PAD_TO) return null;
    const length = plain[1] ?? 0;
    return length > PAD_TO - 2 ? null : plain.subarray(2, 2 + length).toString("utf8");
  } catch {
    return null;
  }
}
