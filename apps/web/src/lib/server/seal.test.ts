// SPDX-FileCopyrightText: 2026 Qohesion contributors
// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { createCipheriv, createPublicKey, diffieHellman, generateKeyPairSync, hkdfSync, randomBytes } from "node:crypto";
import { generateCountingKeyBytes, formatCountingKey, keyFromInput, parseShares, shareSecret, generateCountingKeys, keyMatches, normalizeCountingKey, open, seal, blockSizeFor, textLimit } from "./seal.js";

describe("sealed ballots", () => {
  it("opens with the counting key and with no other", () => {
    const a = generateCountingKeys();
    const b = generateCountingKeys();
    const sealed = seal(a.publicKey, "against");
    expect(open(a.countingKey, sealed)).toBe("against");
    expect(open(b.countingKey, sealed)).toBeNull();
  });

  it("gives every choice a ciphertext of the same length, so the size does not show the choice", () => {
    const { publicKey, countingKey } = generateCountingKeys();
    const sizes = new Set(["for", "against", "abstain", "p1", "a-much-longer-option-identifier"].map((c) => seal(publicKey, c).length));
    expect(sizes.size).toBe(1);
    expect(open(countingKey, seal(publicKey, "a-much-longer-option-identifier"))).toBe("a-much-longer-option-identifier");
    expect(() => seal(publicKey, "x".repeat(255))).toThrow();
  });

  it("pads to a block set by the poll: 256 bytes up to 254 of text, then a multiple of 256 with a two-byte length", () => {
    expect(blockSizeFor(0)).toBe(256);
    expect(blockSizeFor(254)).toBe(256);
    expect(blockSizeFor(255)).toBe(512);
    expect(blockSizeFor(509)).toBe(512);
    expect(blockSizeFor(510)).toBe(768);
    expect(textLimit(256)).toBe(254);
    expect(textLimit(512)).toBe(509);
    const { publicKey, countingKey } = generateCountingKeys();
    const ciphertext = (text: string, block: number) => Buffer.from(seal(publicKey, text, block), "base64url").length;
    // 32 bytes of key, 12 of nonce, 16 of tag, then the block.
    expect(ciphertext("", 256)).toBe(60 + 256);
    expect(ciphertext("", 768)).toBe(60 + 768);
    expect(ciphertext("x".repeat(509), 512)).toBe(ciphertext("", 512));
    for (const text of ["", "o1", '{"q1":"o1,o3"}', "x".repeat(254), "y".repeat(300), "z".repeat(509), "é".repeat(200)]) {
      const block = blockSizeFor(Buffer.byteLength(text));
      expect(open(countingKey, seal(publicKey, text, block))).toBe(text);
    }
    expect(open(countingKey, seal(publicKey, "x".repeat(509), 512))).toBe("x".repeat(509));
    expect(() => seal(publicKey, "x".repeat(510), 512)).toThrow();
    expect(() => seal(publicKey, "x", 300)).toThrow();
    expect(() => seal(publicKey, "x", 100)).toThrow();
  });

  it("refuses a large block whose length prefix or size is not valid", () => {
    const { publicKey, countingKey } = generateCountingKeys();
    // The sealing written out, so that a plaintext the application never writes can be sealed for the test.
    const sealRaw = (plain: Buffer): string => {
      const recipient = createPublicKey({ key: Buffer.concat([Buffer.from("302a300506032b656e032100", "hex"), Buffer.from(publicKey, "base64url")]), format: "der", type: "spki" });
      const ephemeral = generateKeyPairSync("x25519");
      const ephemeralPublic = Buffer.from(ephemeral.publicKey.export({ format: "der", type: "spki" }).subarray(-32));
      const key = Buffer.from(hkdfSync("sha256", diffieHellman({ privateKey: ephemeral.privateKey, publicKey: recipient }), ephemeralPublic, Buffer.from("qohesion-ballot-v1"), 32));
      const iv = randomBytes(12);
      const cipher = createCipheriv("aes-256-gcm", key, iv);
      const body = Buffer.concat([cipher.update(plain), cipher.final()]);
      return Buffer.concat([ephemeralPublic, iv, cipher.getAuthTag(), body]).toString("base64url");
    };
    const block = (size: number, length: number): Buffer => {
      const out = Buffer.alloc(size);
      out[0] = 1;
      out.writeUInt16BE(length, 1);
      return out;
    };
    expect(open(countingKey, sealRaw(block(512, 4)))).toBe("\0\0\0\0");
    expect(open(countingKey, sealRaw(block(512, 510)))).toBeNull();
    expect(open(countingKey, sealRaw(block(512, 0xffff)))).toBeNull();
    // A block of 256 bytes has its own layout, and a size that is not a multiple of 256 is not a block.
    expect(open(countingKey, sealRaw(block(256, 4)))).toBeNull();
    expect(open(countingKey, sealRaw(block(300, 4)))).toBeNull();
    // The same text in a larger block than the poll needs still opens: the block size is not part of the text.
    expect(open(countingKey, seal(publicKey, "o1", 1024))).toBe("o1");
  });

  it("opens a ballot sealed before padding existed, with the bare text as its plaintext", () => {
    const { publicKey, countingKey } = generateCountingKeys();
    // The sealing of the first builds, written out: the plaintext is the option id and nothing else.
    const recipient = createPublicKey({ key: Buffer.concat([Buffer.from("302a300506032b656e032100", "hex"), Buffer.from(publicKey, "base64url")]), format: "der", type: "spki" });
    const ephemeral = generateKeyPairSync("x25519");
    const ephemeralPublic = Buffer.from(ephemeral.publicKey.export({ format: "der", type: "spki" }).subarray(-32));
    const shared = diffieHellman({ privateKey: ephemeral.privateKey, publicKey: recipient });
    const key = Buffer.from(hkdfSync("sha256", shared, ephemeralPublic, Buffer.from("qohesion-ballot-v1"), 32));
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", key, iv);
    const body = Buffer.concat([cipher.update("against", "utf8"), cipher.final()]);
    const legacy = Buffer.concat([ephemeralPublic, iv, cipher.getAuthTag(), body]).toString("base64url");
    expect(open(countingKey, legacy)).toBe("against");
  });

  it("gives a different ciphertext each time and hides the choice", () => {
    const { publicKey } = generateCountingKeys();
    const one = seal(publicKey, "for");
    expect(one).not.toBe(seal(publicKey, "for"));
    expect(Buffer.from(one, "base64url").toString("latin1")).not.toContain("for");
  });

  it("refuses a ballot that was altered", () => {
    const keys = generateCountingKeys();
    const sealed = Buffer.from(seal(keys.publicKey, "for"), "base64url");
    sealed[sealed.length - 1] = (sealed[sealed.length - 1] ?? 0) ^ 1;
    expect(open(keys.countingKey, sealed.toString("base64url"))).toBeNull();
    expect(open(keys.countingKey, "short")).toBeNull();
  });

  it("writes the counting key in groups and accepts any spelling of it", () => {
    const { countingKey, publicKey } = generateCountingKeys();
    expect(countingKey).toMatch(/^QC(-[0-9A-Z]{1,4}){13}$/);
    const sloppy = countingKey.toLowerCase().replaceAll("-", "  ");
    expect(normalizeCountingKey(sloppy)).toBe(normalizeCountingKey(countingKey));
    expect(keyMatches(sloppy, publicKey)).toBe(true);
    expect(open(sloppy, seal(publicKey, "abstain"))).toBe("abstain");
  });

  it("recognises a key that does not belong to the poll", () => {
    const a = generateCountingKeys();
    const b = generateCountingKeys();
    expect(keyMatches(b.countingKey, a.publicKey)).toBe(false);
    expect(keyMatches("not a key", a.publicKey)).toBe(false);
  });
});

describe("a counting key shared between administrators", () => {
  it("opens the ballots with k shares typed in any layout, and not with fewer", () => {
    const { publicKey, secret } = generateCountingKeyBytes();
    const shares = shareSecret(secret, 2, 3);
    expect(shares[0]).toMatch(/^QS-2-1(-[0-9A-Z]{1,4}){13}$/);
    const sealedBallot = seal(publicKey, "for");
    const key = formatCountingKey(secret);
    expect(open(keyFromInput(`${shares[2]}\n  ${shares[0]!.toLowerCase()}`), sealedBallot)).toBe("for");
    expect(keyFromInput(`${shares[1]} ${shares[2]}`)).toBe(key);
    expect(keyMatches(keyFromInput(shares[1]!), publicKey)).toBe(false);
  });

  it("passes a plain counting key through unchanged and reads shares out of a text", () => {
    const { countingKey } = generateCountingKeys();
    expect(keyFromInput(countingKey)).toBe(countingKey);
    const { secret } = generateCountingKeyBytes();
    expect(parseShares(shareSecret(secret, 2, 3).join(" and "))).toHaveLength(3);
  });
});
